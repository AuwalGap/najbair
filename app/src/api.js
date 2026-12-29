import { mockCatalog } from './mock';

// Public backend address only — never supplier keys/secrets in the app.
// Defaults to the live Render TEST backend; override per environment.
export const API_URL = (process.env.EXPO_PUBLIC_API_URL || 'https://najbair.onrender.com').replace(/\/$/, '');
export const isTestMode = true; // sample prices + no real payment until launch

// TODO(launch): persist token in expo-secure-store instead of memory.
// In-memory only for now: closing the app signs the user out.
let authToken = null;
let currentUser = null;
export const getToken = () => authToken;
export const getCurrentUser = () => currentUser;
export function clearSession() { authToken = null; currentUser = null; }

export class ApiError extends Error {
  constructor(message, { status = 0, code = 'network' } = {}) {
    super(message); this.status = status; this.code = code;
  }
}

// Render free tier sleeps when idle; first request can take ~1 minute.
const TIMEOUT_MS = 75000;
export const COLD_START_HINT = 'Waking the Najbair test server… free hosting can take up to a minute. Please wait, or tap retry.';

async function request(path, { method = 'GET', body, auth = true } = {}) {
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), TIMEOUT_MS) : null;
  let res;
  try {
    res = await fetch(API_URL + path, {
      method,
      headers: {
        'Content-Type': 'application/json',
        ...(auth && authToken ? { Authorization: 'Bearer ' + authToken } : {}),
      },
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
      ...(controller ? { signal: controller.signal } : {}),
    });
  } catch (e) {
    throw new ApiError(
      e && e.name === 'AbortError'
        ? 'Server took too long to wake up. Check your connection and tap retry.'
        : 'Cannot reach the Najbair server. Check your connection and tap retry.',
      { code: 'network' },
    );
  } finally {
    if (timer) clearTimeout(timer);
  }
  let data = null;
  try { data = await res.json(); } catch (e) { /* non-JSON */ }
  if (!res.ok) {
    const err = (data && data.error) || {};
    if (res.status === 401 && auth) clearSession();
    throw new ApiError(err.message || ('Request failed (' + res.status + ')'), { status: res.status, code: err.code || 'http' });
  }
  return data;
}

export async function register({ name, email, password, phone }) {
  const data = await request('/api/auth/register', { method: 'POST', auth: false, body: { name, email, password, phone } });
  authToken = data.token; currentUser = data.user;
  return data.user;
}

export async function login({ email, password }) {
  const data = await request('/api/auth/login', { method: 'POST', auth: false, body: { email, password } });
  authToken = data.token; currentUser = data.user;
  return data.user;
}

const KIND = { hotel: 'hotels', flight: 'flights', transfer: 'transfers' };
const SUBTITLE = {
  hotel: 'Hotel · per night (sample price)',
  flight: 'Flight · per passenger (sample price)',
  transfer: 'Transfer · fixed price (sample price)',
};

export function normalizeCatalogue(items) {
  const grouped = { hotels: [], flights: [], transfers: [], source: 'backend' };
  for (const item of items || []) {
    const kind = KIND[item.serviceType];
    if (!kind) continue;
    grouped[kind].push({
      id: item.sku,
      sku: item.sku,
      type: item.serviceType,
      title: item.title,
      subtitle: SUBTITLE[item.serviceType],
      priceNGN: Math.round((item.customerAmountMinor || 0) / 100),
      meta: 'Server price · TEST sample',
      details: 'Price comes from the Najbair backend and is locked in a quote before booking. Sample/test price — real supplier prices replace this before launch.',
      source: 'backend',
    });
  }
  return grouped;
}

/** Catalogue from backend when signed in; labelled offline mock fallback. */
export async function fetchCatalog() {
  if (!authToken) return { ...mockCatalog, source: 'offline' };
  try {
    const data = await request('/api/catalogue');
    const grouped = normalizeCatalogue(data.items);
    if (!grouped.hotels.length && !grouped.flights.length && !grouped.transfers.length) {
      return { ...mockCatalog, source: 'offline' };
    }
    return grouped;
  } catch (e) {
    return { ...mockCatalog, source: 'offline', error: e.message };
  }
}

/** Ask backend to price + lock. Client never sends prices. */
export async function createQuote({ sku, quantity = 1, details }) {
  const data = await request('/api/quotes', { method: 'POST', body: { sku, quantity, details } });
  return data.quote;
}

/** Book using ONLY the locked quote id (+ traveller details). No prices sent. */
export async function createBookingFromQuote({ quoteId, details }) {
  const data = await request('/api/bookings', { method: 'POST', body: { quoteId, details } });
  return data; // { booking, order, quote, ignoredClientPrices }
}

/** TEST payment only (backend 403s unless ALLOW_TEST_PAYMENTS=true).
 *  Idempotent on the backend: tapping twice never writes the ledger twice. */
export async function testPayBooking(bookingId) {
  return request('/api/bookings/' + encodeURIComponent(bookingId) + '/test-pay', { method: 'POST', body: {} });
}

export async function fetchTripsAndBookings() {
  const [tripsData, bookingsData] = await Promise.all([
    request('/api/trips'),
    request('/api/bookings'),
  ]);
  return { trips: tripsData.trips || [], bookings: bookingsData.bookings || [] };
}

export const health = () => request('/health', { auth: false });
