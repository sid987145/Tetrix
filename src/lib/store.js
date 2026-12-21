import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { createRequire } from 'node:module';
import { HOLD_TTL_MS } from './constants.js';

const require = createRequire(import.meta.url);
const DATA_DIR = path.join(process.cwd(), '.data');
const DB_FILE = path.join(DATA_DIR, 'tetrix-db.json');

let writeQueue = Promise.resolve();
let pgPool = null;
let redisClient = null;

// Short-TTL circuit breaker so offline DBs never stall requests or spam stack traces
const PROBE_TTL_MS = 15_000;
let mongoHealthCache = { ok: null, checkedAt: 0 };
let pgHealthCache = { ok: null, checkedAt: 0 };
let redisHealthCache = { ok: null, checkedAt: 0 };
let mongoIndexesReady = false;
let warnedFallback = false;

function withMutex(fn) {
  const next = writeQueue.then(fn, fn);
  writeQueue = next.catch(() => {});
  return next;
}

function isConnectionError(err) {
  if (!err) return false;
  const code = err.code || '';
  const msg = `${err.name || ''} ${err.message || ''}`;
  if (
    ['ECONNREFUSED', 'ENOTFOUND', 'ETIMEDOUT', 'EHOSTUNREACH', 'ECONNRESET', '57P03'].includes(code) ||
    msg.includes('AggregateError') ||
    msg.includes('Connection is closed') ||
    msg.includes('ServerSelectionError') ||
    msg.includes('MongoNetworkError') ||
    msg.includes('MongoServerSelectionError')
  ) {
    return true;
  }
  if (Array.isArray(err.errors)) {
    return err.errors.some((e) => isConnectionError(e));
  }
  return false;
}

// ---------- MongoDB Atlas (Primary Production Store) ----------
function resolveMongoDbName(uri) {
  if (process.env.MONGODB_DB_NAME) return String(process.env.MONGODB_DB_NAME).trim();
  try {
    const u = new URL(uri.replace(/^mongodb\+srv:/, 'https:').replace(/^mongodb:/, 'http:'));
    const pathName = u.pathname.replace(/^\//, '').split('/')[0];
    return pathName || 'tetrix';
  } catch {
    return 'tetrix';
  }
}

async function getActiveMongoDb() {
  const uri = process.env.MONGODB_URI;
  if (!uri) return null;

  const now = Date.now();
  if (mongoHealthCache.ok === false && now - mongoHealthCache.checkedAt < PROBE_TTL_MS) {
    return null;
  }

  try {
    const { MongoClient } = require('mongodb');
    if (!globalThis.__tetrixMongoClientPromise) {
      const client = new MongoClient(uri, {
        maxPoolSize: 10,
        serverSelectionTimeoutMS: 4_000,
        connectTimeoutMS: 4_000,
      });
      globalThis.__tetrixMongoClientPromise = client.connect().catch((err) => {
        globalThis.__tetrixMongoClientPromise = null;
        throw err;
      });
    }
    const client = await globalThis.__tetrixMongoClientPromise;
    const db = client.db(resolveMongoDbName(uri));

    if (!mongoIndexesReady) {
      mongoIndexesReady = true;
      await Promise.all([
        db.collection('users').createIndex({ email: 1 }, { unique: true }),
        db.collection('bookings').createIndex({ code: 1 }, { unique: true }),
        db.collection('bookings').createIndex({ userId: 1, createdAt: -1 }),
        db.collection('bookings').createIndex({ showId: 1 }),
        db.collection('booked_seats').createIndex({ showId: 1, seatId: 1 }, { unique: true }),
        db.collection('holds').createIndex({ showId: 1, seatId: 1 }, { unique: true }),
        db.collection('holds').createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
      ]).catch(() => {
        mongoIndexesReady = false;
      });
    }

    mongoHealthCache = { ok: true, checkedAt: now };
    return db;
  } catch {
    mongoHealthCache = { ok: false, checkedAt: now };
    if (!warnedFallback) {
      warnedFallback = true;
      console.warn('[tetrix-store] MongoDB unreachable — falling back cleanly (check MONGODB_URI / Atlas IP allowlist).');
    }
    return null;
  }
}

// ---------- PostgreSQL + Redis (Optional Secondary) ----------
export function getPgPool() {
  if (!process.env.DATABASE_URL || process.env.MONGODB_URI) return null;
  if (!pgPool) {
    const { Pool } = require('pg');
    pgPool = new Pool({
      connectionString: process.env.DATABASE_URL,
      max: 10,
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 1_500,
    });
    pgPool.on('error', () => {
      pgHealthCache = { ok: false, checkedAt: Date.now() };
    });
  }
  return pgPool;
}

export function getRedisClient() {
  if (!process.env.REDIS_URL) return null;
  if (!redisClient) {
    const Redis = require('ioredis');
    redisClient = new Redis(process.env.REDIS_URL, {
      maxRetriesPerRequest: 1,
      connectTimeout: 1_500,
      enableReadyCheck: true,
      lazyConnect: true,
      retryStrategy: (times) => (times > 2 ? null : Math.min(times * 200, 800)),
    });
    redisClient.on('error', () => {
      redisHealthCache = { ok: false, checkedAt: Date.now() };
    });
  }
  return redisClient;
}

export async function getActivePgPool() {
  const pool = getPgPool();
  if (!pool) return null;
  const now = Date.now();
  if (pgHealthCache.ok === false && now - pgHealthCache.checkedAt < PROBE_TTL_MS) return null;
  if (pgHealthCache.ok === true && now - pgHealthCache.checkedAt < PROBE_TTL_MS) return pool;
  try {
    await pool.query('SELECT 1');
    pgHealthCache = { ok: true, checkedAt: now };
    return pool;
  } catch {
    pgHealthCache = { ok: false, checkedAt: now };
    return null;
  }
}

export async function getActiveRedisClient() {
  const redis = getRedisClient();
  if (!redis) return null;
  const now = Date.now();
  if (redisHealthCache.ok === false && now - redisHealthCache.checkedAt < PROBE_TTL_MS) return null;
  if (redisHealthCache.ok === true && now - redisHealthCache.checkedAt < PROBE_TTL_MS) return redis;
  try {
    if (redis.status === 'wait') await redis.connect();
    const pong = await redis.ping();
    if (pong === 'PONG') {
      redisHealthCache = { ok: true, checkedAt: now };
      return redis;
    }
  } catch {
    redisHealthCache = { ok: false, checkedAt: now };
  }
  return null;
}

// ---------- Local Atomic JSON Fallback ----------
async function readJsonDb() {
  try {
    const raw = await fs.readFile(DB_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    return { users: parsed.users || [], bookings: parsed.bookings || [], holds: parsed.holds || {} };
  } catch {
    return { users: [], bookings: [], holds: {} };
  }
}

async function writeJsonDb(data) {
  await fs.mkdir(DATA_DIR, { recursive: true });
  const tmpFile = `${DB_FILE}.${crypto.randomBytes(6).toString('hex')}.tmp`;
  await fs.writeFile(tmpFile, JSON.stringify(data, null, 2), 'utf8');
  await fs.rename(tmpFile, DB_FILE);
}

function pruneExpiredHolds(holds, now = Date.now()) {
  const cleaned = {};
  for (const [showId, seatMap] of Object.entries(holds || {})) {
    const active = {};
    for (const [seatId, hold] of Object.entries(seatMap || {})) {
      if (hold && hold.expiresAt > now) active[seatId] = hold;
    }
    if (Object.keys(active).length > 0) cleaned[showId] = active;
  }
  return cleaned;
}

// ---------- Public Health ----------
export async function getStoreHealth() {
  const mongo = await getActiveMongoDb();
  if (mongo) {
    return {
      mode: 'mongodb',
      holdsBackend: 'mongodb-ttl',
      ok: true,
      mongodb: 'connected',
    };
  }
  const pg = await getActivePgPool();
  const redis = await getActiveRedisClient();
  const status = {
    mode: pg ? 'postgres' : 'json-file-fallback',
    holdsBackend: redis ? 'redis' : 'json-file-fallback',
    ok: true,
  };
  if (process.env.MONGODB_URI) status.mongodb = 'offline (using fallback)';
  if (process.env.DATABASE_URL && !process.env.MONGODB_URI) status.postgres = pg ? 'connected' : 'offline';
  if (process.env.REDIS_URL) status.redis = redis ? 'connected' : 'offline';
  return status;
}

// ---------- Users ----------
export async function findUserByEmail(email) {
  const normalized = String(email || '').trim().toLowerCase();
  if (!normalized) return null;

  const mongo = await getActiveMongoDb();
  if (mongo) {
    try {
      const doc = await mongo.collection('users').findOne(
        { email: normalized },
        { projection: { _id: 0, id: 1, name: 1, email: 1, phone: 1, passwordHash: 1, createdAt: 1 } }
      );
      return doc || null;
    } catch (err) {
      if (!isConnectionError(err)) throw err;
      mongoHealthCache = { ok: false, checkedAt: Date.now() };
    }
  }

  const pool = await getActivePgPool();
  if (pool) {
    try {
      const res = await pool.query(
        'SELECT id, name, email, phone, password_hash AS "passwordHash", created_at AS "createdAt" FROM users WHERE email = $1',
        [normalized]
      );
      return res.rows[0] || null;
    } catch (err) {
      if (!isConnectionError(err)) throw err;
      pgHealthCache = { ok: false, checkedAt: Date.now() };
    }
  }

  const db = await readJsonDb();
  return db.users.find((u) => u.email === normalized) || null;
}

export async function createUser({ name, email, phone = '', passwordHash }) {
  const normalized = String(email || '').trim().toLowerCase();
  const user = {
    id: crypto.randomUUID(),
    name: String(name || '').trim().slice(0, 100),
    email: normalized,
    phone: String(phone || '').trim().slice(0, 24),
    passwordHash: String(passwordHash || ''),
    createdAt: new Date().toISOString(),
  };

  const mongo = await getActiveMongoDb();
  if (mongo) {
    try {
      await mongo.collection('users').insertOne({ ...user });
      return { ok: true, user };
    } catch (err) {
      if (err.code === 11000) return { ok: false };
      if (!isConnectionError(err)) throw err;
      mongoHealthCache = { ok: false, checkedAt: Date.now() };
    }
  }

  const pool = await getActivePgPool();
  if (pool) {
    try {
      await pool.query(
        'INSERT INTO users (id, name, email, phone, password_hash, created_at) VALUES ($1, $2, $3, $4, $5, $6)',
        [user.id, user.name, user.email, user.phone, user.passwordHash, user.createdAt]
      );
      return { ok: true, user };
    } catch (err) {
      if (err.code === '23505') return { ok: false };
      if (!isConnectionError(err)) throw err;
      pgHealthCache = { ok: false, checkedAt: Date.now() };
    }
  }

  return withMutex(async () => {
    const db = await readJsonDb();
    if (db.users.some((u) => u.email === normalized)) return { ok: false };
    db.users.push(user);
    await writeJsonDb(db);
    return { ok: true, user };
  });
}

// ---------- Seat Occupancy & Holds ----------
export async function getShowOccupancy(showId, sessionId) {
  const safeShowId = String(showId || '');
  const safeSessionId = String(sessionId || '');
  const bookedSet = new Set();
  const heldByOthers = new Set();
  const heldByUser = [];
  let holdExpiresAt = null;

  const mongo = await getActiveMongoDb();
  if (mongo) {
    try {
      const nowDate = new Date();
      const [bookedDocs, holdDocs] = await Promise.all([
        mongo.collection('booked_seats').find({ showId: safeShowId }, { projection: { _id: 0, seatId: 1 } }).toArray(),
        mongo.collection('holds').find(
          { showId: safeShowId, expiresAt: { $gt: nowDate } },
          { projection: { _id: 0, seatId: 1, sessionId: 1, expiresAt: 1 } }
        ).toArray(),
      ]);
      for (const b of bookedDocs) bookedSet.add(b.seatId);
      for (const h of holdDocs) {
        const expMs = h.expiresAt instanceof Date ? h.expiresAt.getTime() : Number(h.expiresAt);
        if (h.sessionId === safeSessionId) {
          heldByUser.push(h.seatId);
          if (!holdExpiresAt || expMs > holdExpiresAt) holdExpiresAt = expMs;
        } else {
          heldByOthers.add(h.seatId);
        }
      }
      return { booked: [...bookedSet], heldByOthers: [...heldByOthers], heldByUser, holdExpiresAt };
    } catch (err) {
      if (!isConnectionError(err)) throw err;
      mongoHealthCache = { ok: false, checkedAt: Date.now() };
    }
  }

  const db = await readJsonDb();
  const now = Date.now();
  for (const b of db.bookings) {
    if (b.showId === safeShowId && b.status === 'CONFIRMED') {
      for (const s of b.seats) bookedSet.add(s);
    }
  }
  const showHolds = db.holds?.[safeShowId] || {};
  for (const [seatId, hold] of Object.entries(showHolds)) {
    if (hold.expiresAt <= now) continue;
    if (hold.sessionId === safeSessionId) {
      heldByUser.push(seatId);
      if (!holdExpiresAt || hold.expiresAt > holdExpiresAt) holdExpiresAt = hold.expiresAt;
    } else {
      heldByOthers.add(seatId);
    }
  }
  return { booked: [...bookedSet], heldByOthers: [...heldByOthers], heldByUser, holdExpiresAt };
}

export async function lockSeats({ showId, seats, sessionId, seededOccupied = [] }) {
  const safeShowId = String(showId || '');
  const safeSessionId = String(sessionId || '');
  const safeSeats = seats.map((s) => String(s).trim().toUpperCase());
  const now = Date.now();
  const expiresAt = now + HOLD_TTL_MS;
  const expiresAtDate = new Date(expiresAt);

  const seededSet = new Set(seededOccupied);
  const seededConflicts = safeSeats.filter((s) => seededSet.has(s));
  if (seededConflicts.length > 0) return { ok: false, conflicts: seededConflicts };

  const mongo = await getActiveMongoDb();
  if (mongo) {
    try {
      const bookedHits = await mongo.collection('booked_seats').find(
        { showId: safeShowId, seatId: { $in: safeSeats } },
        { projection: { _id: 0, seatId: 1 } }
      ).toArray();
      if (bookedHits.length > 0) return { ok: false, conflicts: bookedHits.map((b) => b.seatId) };

      const activeOtherHolds = await mongo.collection('holds').find(
        {
          showId: safeShowId,
          seatId: { $in: safeSeats },
          sessionId: { $ne: safeSessionId },
          expiresAt: { $gt: new Date(now) },
        },
        { projection: { _id: 0, seatId: 1 } }
      ).toArray();
      if (activeOtherHolds.length > 0) return { ok: false, conflicts: activeOtherHolds.map((h) => h.seatId) };

      // Replace previous holds for this session on this show
      await mongo.collection('holds').deleteMany({ showId: safeShowId, sessionId: safeSessionId });

      const ops = safeSeats.map((seatId) => ({
        updateOne: {
          filter: { showId: safeShowId, seatId },
          update: { $set: { showId: safeShowId, seatId, sessionId: safeSessionId, expiresAt: expiresAtDate } },
          upsert: true,
        },
      }));
      if (ops.length > 0) await mongo.collection('holds').bulkWrite(ops);

      return { ok: true, seats: safeSeats, expiresAt };
    } catch (err) {
      if (err.code === 11000) return { ok: false, conflicts: safeSeats };
      if (!isConnectionError(err)) throw err;
      mongoHealthCache = { ok: false, checkedAt: Date.now() };
    }
  }

  return withMutex(async () => {
    const db = await readJsonDb();
    db.holds = pruneExpiredHolds(db.holds, now);
    const bookedSet = new Set();
    for (const b of db.bookings) {
      if (b.showId === safeShowId && b.status === 'CONFIRMED') {
        for (const s of b.seats) bookedSet.add(s);
      }
    }
    const showHolds = db.holds[safeShowId] || {};
    const conflicts = safeSeats.filter(
      (s) => bookedSet.has(s) || (showHolds[s] && showHolds[s].sessionId !== safeSessionId)
    );
    if (conflicts.length > 0) return { ok: false, conflicts };

    for (const [seatId, hold] of Object.entries(showHolds)) {
      if (hold.sessionId === safeSessionId) delete showHolds[seatId];
    }
    for (const seat of safeSeats) showHolds[seat] = { sessionId: safeSessionId, expiresAt };
    db.holds[safeShowId] = showHolds;
    await writeJsonDb(db);
    return { ok: true, seats: safeSeats, expiresAt };
  });
}

export async function releaseSeats({ showId, sessionId }) {
  const safeShowId = String(showId || '');
  const safeSessionId = String(sessionId || '');

  const mongo = await getActiveMongoDb();
  if (mongo) {
    try {
      await mongo.collection('holds').deleteMany({ showId: safeShowId, sessionId: safeSessionId });
      return { released: true };
    } catch (err) {
      if (!isConnectionError(err)) throw err;
      mongoHealthCache = { ok: false, checkedAt: Date.now() };
    }
  }

  return withMutex(async () => {
    const db = await readJsonDb();
    const showHolds = db.holds?.[safeShowId];
    if (showHolds) {
      for (const [seatId, hold] of Object.entries(showHolds)) {
        if (hold.sessionId === safeSessionId) delete showHolds[seatId];
      }
      await writeJsonDb(db);
    }
    return { released: true };
  });
}

// ---------- Bookings ----------
function generateBookingCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = '';
  const bytes = crypto.randomBytes(6);
  for (let i = 0; i < 6; i += 1) suffix += chars[bytes[i] % chars.length];
  return `TX-${suffix}`;
}

export async function createBooking(bookingInput, sessionId, seededBooked = []) {
  const code = generateBookingCode();
  const createdAt = new Date().toISOString();
  const safeSeats = bookingInput.seats.map((s) => String(s).trim().toUpperCase()).sort();
  const booking = { ...bookingInput, seats: safeSeats, code, status: 'CONFIRMED', createdAt };

  const seededSet = new Set(seededBooked);
  const seededConflicts = safeSeats.filter((s) => seededSet.has(s));
  if (seededConflicts.length > 0) return { ok: false, conflicts: seededConflicts };

  const mongo = await getActiveMongoDb();
  if (mongo) {
    const insertedSeats = [];
    try {
      // Unique index on { showId, seatId } prevents double booking even under concurrent requests
      for (const seatId of safeSeats) {
        await mongo.collection('booked_seats').insertOne({
          showId: String(booking.showId),
          seatId,
          bookingCode: code,
          createdAt: new Date(),
        });
        insertedSeats.push(seatId);
      }
      await mongo.collection('bookings').insertOne({ ...booking });
      await mongo.collection('holds').deleteMany({ showId: String(booking.showId), seatId: { $in: safeSeats } });
      return { ok: true, booking };
    } catch (err) {
      // Rollback any partially inserted seats
      if (insertedSeats.length > 0) {
        await mongo.collection('booked_seats').deleteMany({ bookingCode: code }).catch(() => {});
      }
      if (err.code === 11000) return { ok: false, conflicts: safeSeats };
      if (!isConnectionError(err)) throw err;
      mongoHealthCache = { ok: false, checkedAt: Date.now() };
    }
  }

  return withMutex(async () => {
    const db = await readJsonDb();
    db.holds = pruneExpiredHolds(db.holds, Date.now());
    const bookedSet = new Set();
    for (const b of db.bookings) {
      if (b.showId === booking.showId && b.status === 'CONFIRMED') {
        for (const s of b.seats) bookedSet.add(s);
      }
    }
    const showHolds = db.holds[booking.showId] || {};
    const conflicts = safeSeats.filter(
      (s) => bookedSet.has(s) || (showHolds[s] && showHolds[s].sessionId !== sessionId)
    );
    if (conflicts.length > 0) return { ok: false, conflicts };

    for (const seat of safeSeats) delete showHolds[seat];
    db.bookings.unshift(booking);
    await writeJsonDb(db);
    return { ok: true, booking };
  });
}

export async function getBookingByCode(code) {
  const normalized = String(code || '').trim().toUpperCase();
  if (!normalized) return null;

  const mongo = await getActiveMongoDb();
  if (mongo) {
    try {
      const doc = await mongo.collection('bookings').findOne({ code: normalized }, { projection: { _id: 0 } });
      return doc || null;
    } catch (err) {
      if (!isConnectionError(err)) throw err;
      mongoHealthCache = { ok: false, checkedAt: Date.now() };
    }
  }

  const db = await readJsonDb();
  return db.bookings.find((b) => b.code === normalized) || null;
}

export async function listBookings({ userId }) {
  if (!userId) return [];
  const safeUserId = String(userId);

  const mongo = await getActiveMongoDb();
  if (mongo) {
    try {
      return await mongo.collection('bookings')
        .find({ userId: safeUserId }, { projection: { _id: 0 } })
        .sort({ createdAt: -1 })
        .limit(50)
        .toArray();
    } catch (err) {
      if (!isConnectionError(err)) throw err;
      mongoHealthCache = { ok: false, checkedAt: Date.now() };
    }
  }

  const db = await readJsonDb();
  return db.bookings.filter((b) => b.userId === safeUserId);
}

export async function cancelBooking(code) {
  const normalized = String(code || '').trim().toUpperCase();
  if (!normalized) return null;

  const mongo = await getActiveMongoDb();
  if (mongo) {
    try {
      const cancelledAt = new Date().toISOString();
      const updated = await mongo.collection('bookings').findOneAndUpdate(
        { code: normalized },
        { $set: { status: 'CANCELLED', cancelledAt } },
        { returnDocument: 'after', projection: { _id: 0 } }
      );
      if (!updated) return null;
      await mongo.collection('booked_seats').deleteMany({ bookingCode: normalized });
      return updated;
    } catch (err) {
      if (!isConnectionError(err)) throw err;
      mongoHealthCache = { ok: false, checkedAt: Date.now() };
    }
  }

  return withMutex(async () => {
    const db = await readJsonDb();
    const booking = db.bookings.find((b) => b.code === normalized);
    if (!booking) return null;
    booking.status = 'CANCELLED';
    booking.cancelledAt = new Date().toISOString();
    await writeJsonDb(db);
    return booking;
  });
}
