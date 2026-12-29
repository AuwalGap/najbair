/**
 * Al Kiswah transport adapter. Key only from env ALKISWAH_API_KEY,
 * never from the client and never hard-coded. Without a key every
 * method refuses, so no live call can happen by accident.
 * Sandbox/production is decided by which key management supplies.
 */
export class AlKiswahAdapter {
  constructor({ apiKey = process.env.ALKISWAH_API_KEY || '', baseUrl = process.env.ALKISWAH_BASE_URL || 'https://www.kiswahumrahcab.com/api/v1', fetchImpl = fetch } = {}) {
    this.apiKey = apiKey; this.baseUrl = baseUrl.replace(/\/$/, ''); this.fetch = fetchImpl;
  }
  get configured() { return Boolean(this.apiKey); }
  async request(pathname, { method = 'GET', body, idempotencyKey } = {}) {
    if (!this.configured) { const e = new Error('Al Kiswah API key not configured'); e.code = 'provider_not_configured'; e.status = 503; throw e; }
    const res = await this.fetch(`${this.baseUrl}${pathname}`, {
      method,
      headers: { Authorization: `Bearer ${this.apiKey}`, 'Content-Type': 'application/json', ...(idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) { const e = new Error(data?.message || `Al Kiswah request failed (${res.status})`); e.status = res.status; e.data = data; throw e; }
    return data;
  }
  ping() { return this.request('/ping'); }
  products() { return this.request('/products'); }
  quote(payload) { return this.request('/quotes', { method: 'POST', body: payload }); }
  book(payload, idempotencyKey) { return this.request('/bookings', { method: 'POST', body: payload, idempotencyKey }); }
  cancel(bookingRef, payload = {}) { return this.request(`/bookings/${encodeURIComponent(bookingRef)}/cancel`, { method: 'POST', body: payload }); }
}
