const memoryBuckets = new Map();
const MAX_MEMORY_BUCKETS = 5000;

function pruneExpiredBuckets(now) {
  for (const [k, v] of memoryBuckets.entries()) {
    if (v.resetAt <= now) memoryBuckets.delete(k);
  }
  if (memoryBuckets.size > MAX_MEMORY_BUCKETS) {
    const excess = memoryBuckets.size - MAX_MEMORY_BUCKETS;
    let removed = 0;
    for (const k of memoryBuckets.keys()) {
      memoryBuckets.delete(k);
      removed += 1;
      if (removed >= excess) break;
    }
  }
}

export async function checkRateLimit(key, { limit = 60, windowMs = 60_000 } = {}) {
  const now = Date.now();
  const bucketKey = `rl:${key}`;

  if (process.env.REDIS_URL) {
    try {
      const { getRedisClient } = await import('./store.js');
      const redis = getRedisClient();
      if (redis) {
        const count = await redis.incr(bucketKey);
        if (count === 1) await redis.pexpire(bucketKey, windowMs);
        return { allowed: count <= limit, remaining: Math.max(0, limit - count) };
      }
    } catch {
      // Fall back to in-memory limiter if Redis is transiently unreachable
    }
  }

  if (memoryBuckets.size > 1000) {
    pruneExpiredBuckets(now);
  }

  const entry = memoryBuckets.get(bucketKey);
  if (!entry || entry.resetAt <= now) {
    memoryBuckets.set(bucketKey, { count: 1, resetAt: now + windowMs });
    return { allowed: true, remaining: limit - 1 };
  }
  entry.count += 1;
  return { allowed: entry.count <= limit, remaining: Math.max(0, limit - entry.count) };
}

export function getClientIp(request) {
  const xff = request.headers.get('x-forwarded-for');
  if (xff) return xff.split(',')[0].trim();
  return request.headers.get('x-real-ip') || 'unknown';
}
