import { mockCatalog } from './mock';
const API_URL = process.env.EXPO_PUBLIC_API_URL;
export const isTestMode = !API_URL;
async function getJson(path, fallback) {
  if (!API_URL) return fallback;
  try {
    const res = await fetch(API_URL.replace(/\/$/, '') + path);
    if (!res.ok) throw new Error('API ' + res.status);
    return await res.json();
  } catch (e) { return fallback; }
}
export const fetchCatalog = () => getJson('/catalog', mockCatalog);
export async function createBooking(payload) {
  if (!API_URL) {
    return { reference: 'NJB-TEST-' + Math.random().toString(36).slice(2,8).toUpperCase(), status: 'TEST CONFIRMED', ...payload };
  }
  const res = await fetch(API_URL.replace(/\/$/, '') + '/bookings', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload)
  });
  if (!res.ok) throw new Error('Booking failed: ' + res.status);
  return res.json();
}
