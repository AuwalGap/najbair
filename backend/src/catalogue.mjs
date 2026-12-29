/**
 * Server-side price catalogue. The client NEVER sets prices: it picks a
 * sku, the server prices it here, locks the amounts in a quote, and the
 * booking is created from that quote only.
 *
 * TEST/SAMPLE PRICING — not live supplier prices:
 * - Transfers: customer price = Al Kiswah WhatsApp list price (SAR,
 *   2026-12-28) x NGN_PER_SAR (env, default 400, a planning rate, not a
 *   live FX rate). Supplier amount assumes a net rate 20% below list;
 *   that partner discount is NOT agreed yet (management meeting pending),
 *   it only models the intended margin for testing.
 * - Hotels/flights: sample NGN customer prices matching the app mock;
 *   supplier amount assumes 90% of customer price. Real prices must come
 *   from the approved supplier API (Platnova or backup) before live money.
 * - Payment fee: PAYMENT_FEE_BPS env (basis points of customer price,
 *   default 150 = 1.5%) as an estimate until the real provider is chosen.
 * Margin = customer - supplier - fee, all integer kobo.
 */

export const CATALOGUE = [
  // Transfers — supplierListSar from Al Kiswah list; provider alkiswah.
  { sku: 'transfer-jeddah-airport-makkah-sedan', serviceType: 'transfer', provider: 'alkiswah', title: 'Jeddah Airport → Makkah Hotel (Sedan)', supplierListSar: 200 },
  { sku: 'transfer-jeddah-airport-makkah-van', serviceType: 'transfer', provider: 'alkiswah', title: 'Jeddah Airport → Makkah Hotel (Staria/Starex Van)', supplierListSar: 270 },
  { sku: 'transfer-jeddah-airport-makkah-gmc', serviceType: 'transfer', provider: 'alkiswah', title: 'Jeddah Airport → Makkah Hotel (GMC)', supplierListSar: 450 },
  { sku: 'transfer-jeddah-airport-madinah-sedan', serviceType: 'transfer', provider: 'alkiswah', title: 'Jeddah Airport → Madinah Hotel (Sedan)', supplierListSar: 400 },
  { sku: 'transfer-madinah-airport-madinah-sedan', serviceType: 'transfer', provider: 'alkiswah', title: 'Madinah Airport → Madinah Hotel (Sedan)', supplierListSar: 150 },
  { sku: 'transfer-makkah-madinah-sedan', serviceType: 'transfer', provider: 'alkiswah', title: 'Makkah Hotel → Madinah Hotel (Sedan)', supplierListSar: 350 },
  { sku: 'transfer-madinah-makkah-sedan', serviceType: 'transfer', provider: 'alkiswah', title: 'Madinah Hotel → Makkah Hotel (Sedan)', supplierListSar: 350 },
  { sku: 'transfer-makkah-ziyarat-sedan', serviceType: 'transfer', provider: 'alkiswah', title: 'Makkah Ziyarat (Sedan)', supplierListSar: 200 },
  { sku: 'transfer-madinah-ziyarat-sedan', serviceType: 'transfer', provider: 'alkiswah', title: 'Madinah Ziyarat (Sedan)', supplierListSar: 200 },
  // Hotels — sample NGN per night (quantity = nights).
  { sku: 'hotel-makkah-standard', serviceType: 'hotel', provider: 'platnova', title: 'Makkah Hotel — near Haram (Standard Room, per night)', customerNgn: 145_000 },
  { sku: 'hotel-madinah-deluxe', serviceType: 'hotel', provider: 'platnova', title: 'Madinah Hotel — near Prophet Mosque (Deluxe Room, per night)', customerNgn: 132_000 },
  { sku: 'hotel-jeddah-family', serviceType: 'hotel', provider: 'platnova', title: 'Jeddah Corniche Hotel (Family Room, per night)', customerNgn: 118_000 },
  // Flights — sample NGN per passenger (quantity = passengers).
  { sku: 'flight-lagos-jeddah-economy', serviceType: 'flight', provider: 'platnova', title: 'Lagos → Jeddah (Economy)', customerNgn: 840_000 },
  { sku: 'flight-abuja-madinah-economy', serviceType: 'flight', provider: 'platnova', title: 'Abuja → Madinah (Economy)', customerNgn: 875_000 },
  { sku: 'flight-kano-jeddah-economy', serviceType: 'flight', provider: 'platnova', title: 'Kano → Jeddah (Economy)', customerNgn: 815_000 },
];

const bySku = new Map(CATALOGUE.map(i => [i.sku, i]));
export const findCatalogueItem = (sku) => bySku.get(sku) || null;

function positiveNumber(value, fallback) {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? n : fallback;
}

/** Price one catalogue item server-side. Returns kobo amounts + basis. */
export function priceItem(item, { quantity = 1, env = process.env } = {}) {
  const ngnPerSar = positiveNumber(env.NGN_PER_SAR, 400);
  const feeBps = positiveNumber(env.PAYMENT_FEE_BPS, 150);
  let unitCustomerMinor, unitSupplierMinor, supplierOriginal = null, pricingBasis;
  if (item.supplierListSar) {
    unitCustomerMinor = Math.round(item.supplierListSar * ngnPerSar * 100);
    unitSupplierMinor = Math.round(unitCustomerMinor * 0.8); // assumed net, not agreed
    supplierOriginal = { amountMinor: item.supplierListSar * 100 * quantity, currency: 'SAR', note: 'Al Kiswah list price; net partner rate not yet agreed' };
    pricingBasis = `sample_test: Al Kiswah list ${item.supplierListSar} SAR x NGN_PER_SAR ${ngnPerSar}; supplier assumed 20% below list (not agreed)`;
  } else {
    unitCustomerMinor = item.customerNgn * 100;
    unitSupplierMinor = Math.round(unitCustomerMinor * 0.9); // sample assumption
    pricingBasis = 'sample_test: sample NGN price; supplier assumed 90% of customer price';
  }
  const customerAmountMinor = unitCustomerMinor * quantity;
  const supplierAmountMinor = unitSupplierMinor * quantity;
  const paymentFeeMinor = Math.round(customerAmountMinor * feeBps / 10_000);
  const marginMinor = customerAmountMinor - supplierAmountMinor - paymentFeeMinor;
  return { customerAmountMinor, supplierAmountMinor, paymentFeeMinor, marginMinor, supplierOriginal, pricingBasis, ngnPerSar: item.supplierListSar ? ngnPerSar : null };
}

/** Public catalogue view with current server prices (for the app). */
export function publicCatalogue(env = process.env) {
  return CATALOGUE.map(item => {
    const p = priceItem(item, { env });
    return {
      sku: item.sku, serviceType: item.serviceType, provider: item.provider, title: item.title,
      currency: 'NGN', customerAmountMinor: p.customerAmountMinor,
      pricingBasis: p.pricingBasis, sample: true,
    };
  });
}
