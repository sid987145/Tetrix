export const CITIES = ['Mumbai', 'New Delhi', 'Bengaluru', 'Hyderabad', 'Pune', 'Chennai'];

export const FORMAT_MULTIPLIERS = {
  '2D': 1.0,
  'DOLBY ATMOS': 1.12,
  'IMAX 3D': 1.35,
  '4DX': 1.45,
};

export const SEAT_TIERS = [
  { id: 'RECLINER', label: 'Recliner Lounger', rows: ['A', 'B'], cols: 10, basePrice: 650, aislesAfter: [2, 8], wheelchairSeats: [] },
  { id: 'PRIME', label: 'Prime Plush', rows: ['C', 'D', 'E', 'F'], cols: 14, basePrice: 420, aislesAfter: [3, 11], wheelchairSeats: ['F1', 'F14'] },
  { id: 'CLASSIC', label: 'Classic Stadium', rows: ['G', 'H', 'I', 'J'], cols: 14, basePrice: 280, aislesAfter: [3, 11], wheelchairSeats: [] },
];

export const AUDITORIUMS = [
  { id: 'audi-1', name: 'Tetrix Luxe Screen 1', venue: 'Phoenix Palladium', format: 'IMAX 3D' },
  { id: 'audi-2', name: 'Tetrix Atmos Screen 2', venue: 'PVR Icon Grand', format: 'DOLBY ATMOS' },
  { id: 'audi-3', name: 'Tetrix 4DX Screen 3', venue: 'Select Citywalk', format: '4DX' },
  { id: 'audi-4', name: 'Tetrix Classic Screen 4', venue: 'Orion Multiplex', format: '2D' },
];

export const SNACK_MENU = [
  { id: 'caramel-tub', name: 'Caramel Popcorn Tub', description: 'Freshly glazed golden caramel popcorn (Large)', price: 290, veg: true, tag: 'Bestseller' },
  { id: 'nachos-cheese', name: 'Loaded Cheese Nachos', description: 'Crispy tortilla chips with warm cheddar & jalapeno dip', price: 240, veg: true, tag: 'Crispy' },
  { id: 'classic-combo', name: 'Classic Cinema Combo', description: 'Salted butter popcorn + 2 chilled colas', price: 460, veg: true, tag: 'Save ₹60' },
  { id: 'family-pack', name: 'Family Movie Pack', description: '2 Large popcorns + Nachos + 4 beverages', price: 790, veg: true, tag: 'Best Value' },
];

export const PROMO_CODES = {
  TETRIX100: { code: 'TETRIX100', type: 'flat', value: 100, minAmount: 500, description: 'Flat ₹100 off on orders ₹500+' },
  IMAX20: { code: 'IMAX20', type: 'percent', value: 20, maxDiscount: 250, minAmount: 400, description: '20% off up to ₹250 on orders ₹400+' },
  FIRSTSHOW: { code: 'FIRSTSHOW', type: 'flat', value: 150, minAmount: 650, description: 'Flat ₹150 off on orders ₹650+' },
};

export const CONVENIENCE_FEE_PER_SEAT = 32;
export const GST_RATE = 0.18;
export const HOLD_TTL_MS = 8 * 60 * 1000;
export const MAX_SEATS_PER_BOOKING = 8;

export function roundToNearestTen(amount) {
  return Math.round(amount / 10) * 10;
}

export function getTierPrice(basePrice, format) {
  return roundToNearestTen(basePrice * (FORMAT_MULTIPLIERS[format] || 1.0));
}

export function evaluatePromoCode(rawCode, subtotal) {
  if (!rawCode || typeof rawCode !== 'string') {
    return { valid: false, discount: 0, message: 'Enter a promo code.' };
  }
  const code = rawCode.trim().toUpperCase();
  const promo = PROMO_CODES[code];
  if (!promo) {
    return { valid: false, discount: 0, message: `Promo code "${code}" is invalid.` };
  }
  const amount = Number(subtotal) || 0;
  if (amount < promo.minAmount) {
    return { valid: false, discount: 0, message: `${code} requires a minimum order of ₹${promo.minAmount}.` };
  }
  let discount = promo.type === 'flat' ? promo.value : Math.floor((amount * promo.value) / 100);
  if (promo.maxDiscount) discount = Math.min(discount, promo.maxDiscount);
  discount = Math.min(discount, amount);
  return { valid: true, code, discount, description: promo.description, message: `Applied ${code}: saved ₹${discount}!` };
}
