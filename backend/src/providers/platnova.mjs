/**
 * Platnova placeholder adapter (flights + hotels + Naira checkout).
 * No live calls: every method refuses until management supplies keys
 * AND written fee/Travel terms. Implement against Platnova docs then.
 */
export class PlatnovaAdapter {
  constructor({ apiKey = process.env.PLATNOVA_API_KEY || '', baseUrl = process.env.PLATNOVA_BASE_URL || '' } = {}) {
    this.apiKey = apiKey; this.baseUrl = baseUrl;
  }
  get configured() { return Boolean(this.apiKey && this.baseUrl); }
  status() { return { provider: 'platnova', configured: this.configured, services: ['flights', 'hotels', 'ngn_checkout'], note: 'Placeholder: no live calls without env keys and agreed terms.' }; }
  refuse() { const e = new Error('Platnova not configured'); e.code = 'provider_not_configured'; e.status = 503; throw e; }
  async searchFlights() { this.refuse(); }
  async searchHotels() { this.refuse(); }
  async createCheckout() { this.refuse(); }
  async book() { this.refuse(); }
  async cancel() { this.refuse(); }
}
