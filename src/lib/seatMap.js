import {
  AUDITORIUMS,
  CONVENIENCE_FEE_PER_SEAT,
  GST_RATE,
  SEAT_TIERS,
  SNACK_MENU,
  evaluatePromoCode,
  getTierPrice,
} from './constants.js';

export function encodeShowId({ m, c, s, d, t }) {
  return Buffer.from(JSON.stringify({ m, c, s, d, t }), 'utf8').toString('base64url');
}

export function decodeShowId(showId) {
  try {
    const raw = JSON.parse(Buffer.from(showId, 'base64url').toString('utf8'));
    if (!raw.m || !raw.c || !raw.s || !raw.d || !raw.t) return null;
    const audi = AUDITORIUMS.find((a) => a.id === raw.s) || AUDITORIUMS[0];
    return {
      movieId: raw.m,
      city: raw.c,
      screenId: audi.id,
      cinemaName: audi.name,
      cinemaLocation: `${audi.venue}, ${raw.c}`,
      screenName: audi.name,
      format: audi.format,
      dateIso: raw.d,
      time: raw.t,
    };
  } catch {
    return null;
  }
}

function hashSeed(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function getAllSeatMeta(format = '2D') {
  const map = {};
  for (const tier of SEAT_TIERS) {
    const price = getTierPrice(tier.basePrice, format);
    for (const row of tier.rows) {
      for (let col = 1; col <= tier.cols; col += 1) {
        const id = `${row}${col}`;
        map[id] = { id, row, col, tier: tier.id, price, wheelchair: tier.wheelchairSeats.includes(id) };
      }
    }
  }
  return map;
}

export function getPreSeededBookedSeats(showId) {
  const meta = getAllSeatMeta('2D');
  let state = hashSeed(showId);
  const booked = [];
  for (const id of Object.keys(meta)) {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    if (state / 0xffffffff < 0.22 && !meta[id].wheelchair) booked.push(id);
  }
  return booked;
}

export function calculatePricing(seats, format, snacks = [], promoCode = '') {
  const meta = getAllSeatMeta(format);
  let ticketsTotal = 0;
  for (const s of seats) {
    if (!meta[s]) throw new Error(`Invalid seat ID: ${s}`);
    ticketsTotal += meta[s].price;
  }
  let snacksTotal = 0;
  const normalizedSnacks = [];
  for (const item of snacks || []) {
    const qty = Math.max(0, Math.min(20, parseInt(item.qty, 10) || 0));
    if (!qty) continue;
    const found = SNACK_MENU.find((x) => x.id === item.id);
    if (!found) continue;
    snacksTotal += found.price * qty;
    normalizedSnacks.push({ id: found.id, name: found.name, price: found.price, qty });
  }
  const convenienceFee = seats.length * CONVENIENCE_FEE_PER_SEAT;
  const gst = Math.round(convenienceFee * GST_RATE);
  let discount = 0;
  let appliedPromo = null;
  if (promoCode) {
    const res = evaluatePromoCode(promoCode, ticketsTotal + snacksTotal);
    if (res.valid) { discount = res.discount; appliedPromo = res.code; }
  }
  const total = Math.max(0, ticketsTotal + snacksTotal + convenienceFee + gst - discount);
  return { ticketsTotal, snacksTotal, snacks: normalizedSnacks, convenienceFee, gst, discount, promoCode: appliedPromo, total };
}
