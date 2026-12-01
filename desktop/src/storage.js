'use strict';
/*
 * chrome.storage.local for one profile: every key is its own JSON file, so saving a small
 * setting never rewrites the (possibly large) attachments. Writes are atomic (temp file + rename).
 */
const fs = require('fs');
const path = require('path');

const enc = (k) => encodeURIComponent(k).replace(/\./g, '%2E') + '.json';
const dec = (f) => decodeURIComponent(f.slice(0, -5));

class Store {
  constructor(dir) {
    this.dir = dir;
    fs.mkdirSync(dir, { recursive: true });
    this.data = new Map();
    for (const f of fs.readdirSync(dir)) {
      if (!f.endsWith('.json')) continue;
      try {
        this.data.set(dec(f), JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')));
      } catch {
        /* a damaged file is skipped, not fatal */
      }
    }
    this.dirty = new Set();
    this.timer = null;
  }

  get(keys) {
    const out = {};
    const copy = (v) => (v === undefined ? undefined : JSON.parse(JSON.stringify(v)));
    if (keys === null || keys === undefined) {
      for (const [k, v] of this.data) out[k] = copy(v);
    } else if (typeof keys === 'string') {
      if (this.data.has(keys)) out[keys] = copy(this.data.get(keys));
    } else if (Array.isArray(keys)) {
      for (const k of keys) if (this.data.has(k)) out[k] = copy(this.data.get(k));
    } else if (typeof keys === 'object') {
      for (const [k, d] of Object.entries(keys)) out[k] = this.data.has(k) ? copy(this.data.get(k)) : d;
    }
    return out;
  }

  /** Returns chrome.storage-style changes: { key: { oldValue, newValue } }. */
  set(items) {
    const changes = {};
    for (const [k, v] of Object.entries(items || {})) {
      if (v === undefined) continue;
      const old = this.data.get(k);
      const nv = JSON.parse(JSON.stringify(v));
      changes[k] = { oldValue: old, newValue: nv };
      this.data.set(k, nv);
      this.dirty.add(k);
    }
    this.schedule();
    return changes;
  }

  remove(keys) {
    const changes = {};
    for (const k of [].concat(keys || [])) {
      if (!this.data.has(k)) continue;
      changes[k] = { oldValue: this.data.get(k) };
      this.data.delete(k);
      this.dirty.add(k);
    }
    this.schedule();
    return changes;
  }

  clear() {
    return this.remove([...this.data.keys()]);
  }

  schedule() {
    if (!this.timer) this.timer = setTimeout(() => this.flush(), 250);
  }

  flush() {
    clearTimeout(this.timer);
    this.timer = null;
    for (const k of this.dirty) {
      const file = path.join(this.dir, enc(k));
      try {
        if (this.data.has(k)) {
          const tmp = `${file}.tmp`;
          fs.writeFileSync(tmp, JSON.stringify(this.data.get(k)));
          fs.renameSync(tmp, file);
        } else if (fs.existsSync(file)) fs.unlinkSync(file);
      } catch (e) {
        console.error('[RitPost] could not save', k, e.message);
      }
    }
    this.dirty.clear();
  }
}

module.exports = { Store };
