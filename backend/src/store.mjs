import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const COLLECTIONS = ['users','trips','quotes','bookings','orders','ledger','webhookDeliveries','paymentEvents'];
const empty = () => Object.fromEntries(COLLECTIONS.map(c => [c, []]));

/**
 * File-backed JSON repository for the MVP.
 * All app code talks to this small interface (insert/find/findOne/update)
 * so a Postgres repository can replace it without changing routes.
 * Writes are atomic (temp file + rename). Single-process only: do not run
 * multiple backend replicas against one JSON file.
 */
export class JsonStore {
  constructor(file) {
    this.file = file;
    fs.mkdirSync(path.dirname(file), { recursive: true });
    if (fs.existsSync(file)) {
      const parsed = JSON.parse(fs.readFileSync(file, 'utf8'));
      this.data = { ...empty(), ...parsed };
    } else {
      this.data = empty();
      this.save();
    }
  }
  save() {
    const tmp = `${this.file}.tmp-${process.pid}`;
    fs.writeFileSync(tmp, JSON.stringify(this.data, null, 2));
    fs.renameSync(tmp, this.file);
  }
  insert(collection, record) {
    const row = { id: record.id || crypto.randomUUID(), createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(), ...record };
    this.data[collection].push(row);
    this.save();
    return row;
  }
  find(collection, predicate = () => true) { return this.data[collection].filter(predicate); }
  findOne(collection, predicate) { return this.data[collection].find(predicate) || null; }
  update(collection, id, patch) {
    const row = this.findOne(collection, r => r.id === id);
    if (!row) return null;
    Object.assign(row, patch, { updatedAt: new Date().toISOString() });
    this.save();
    return row;
  }
}
