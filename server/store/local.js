// File-based store for local development: .data/db.json + .data/uploads/<giftId>/<file>
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

export function createLocalStore(cfg) {
  const dir = path.resolve(cfg.dataDir);
  const uploads = path.join(dir, 'uploads');
  const dbFile = path.join(dir, 'db.json');
  fs.mkdirSync(uploads, { recursive: true });
  const load = () => { try { const d = JSON.parse(fs.readFileSync(dbFile, 'utf8')); d.visits ||= []; d.responses ||= []; return d; } catch { return { gifts: {}, reports: [], visits: [], responses: [] }; } };
  const save = (db) => { fs.writeFileSync(dbFile + '.tmp', JSON.stringify(db, null, 1)); fs.renameSync(dbFile + '.tmp', dbFile); };
  const all = () => Object.values(load().gifts);
  const prefix = `${cfg.siteUrl}/uploads/`;

  return {
    kind: 'local',
    photoPrefix: prefix,
    uploadsDir: uploads,
    async createGift(rec) { const db = load(); db.gifts[rec.id] = rec; save(db); return rec; },
    async getGift(id) { return load().gifts[id] || null; },
    async getBySlug(slug) { return all().find((g) => g.slug === slug) || null; },
    async getByOrderId(orderId) { return all().find((g) => g.orderId === orderId) || null; },
    async updateGift(id, patch) {
      const db = load(); const g = db.gifts[id]; if (!g) return null;
      if (patch.slug && Object.values(db.gifts).some((x) => x.id !== id && x.slug === patch.slug)) { const e = new Error('slug taken'); e.code = 'SLUG_TAKEN'; throw e; }
      Object.assign(g, patch); save(db); return g;
    },
    async slugTaken(slug, exceptId, pendingSince) {
      return all().some((g) => g.id !== exceptId && (g.slug === slug || (g.pendingSlug === slug && g.status === 'pending' && g.updatedAt > pendingSince)));
    },
    async savePhoto(giftId, buf, ext) {
      const name = crypto.randomBytes(9).toString('base64url') + '.' + ext;
      fs.mkdirSync(path.join(uploads, giftId), { recursive: true });
      fs.writeFileSync(path.join(uploads, giftId, name), buf);
      return { url: prefix + giftId + '/' + name, path: giftId + '/' + name };
    },
    /** A one-time upload address for large files (the song). Locally it's our own dev endpoint. */
    async signedUpload(giftId, ext) {
      const name = crypto.randomBytes(9).toString('base64url') + '.' + ext;
      return { uploadUrl: `${cfg.siteUrl}/api/local-upload/${giftId}/${name}`, url: prefix + giftId + '/' + name, path: giftId + '/' + name, headers: {} };
    },
    async writeUpload(giftId, name, buf) {
      fs.mkdirSync(path.join(uploads, giftId), { recursive: true });
      fs.writeFileSync(path.join(uploads, giftId, path.basename(name)), buf);
    },
    async deletePhotos(paths) { for (const p of paths) { try { fs.unlinkSync(path.join(uploads, p)); } catch {} } },
    async deleteGift(id) {
      if (!/^[0-9a-f-]{36}$/i.test(id)) return; // never let an odd id reach the file system
      const db = load(); delete db.gifts[id]; db.visits = db.visits.filter((v) => v.giftId !== id); db.responses = db.responses.filter((r) => r.giftId !== id); save(db);
      fs.rmSync(path.join(uploads, id), { recursive: true, force: true });
    },
    async findExpired(now, draftCutoff) {
      return all().filter((g) => (g.status !== 'paid' && g.updatedAt < draftCutoff) || (g.status === 'paid' && g.expiresAt && g.expiresAt < now)).map((g) => g.id);
    },
    /** Visit log: who opened a gift link, on what kind of device (no IP or location). */
    async addVisit(v) { const db = load(); db.visits.push(v); save(db); },  /* v includes location + country */
    async recentVisit(giftId, event, device, since) { return load().visits.some((v) => v.giftId === giftId && v.event === event && v.device === device && v.at > since); },
    /** Record how far a device scrolled onto its latest visit row (prefer the 'open' row). */
    async setVisitProgress(giftId, device, page, pages, since) {
      const db = load();
      const rows = db.visits.filter((v) => v.giftId === giftId && v.device === device && v.at > since);
      if (!rows.length) return;
      const row = rows.filter((v) => v.event === 'open').sort((a, b) => b.at - a.at)[0] || rows.sort((a, b) => b.at - a.at)[0];
      row.page = Math.max(row.page || 0, page); if (pages) row.pages = pages;
      save(db);
    },
    async countVisits(giftId) { return load().visits.filter((v) => v.giftId === giftId).length; },
    async listVisits(giftId) { return load().visits.filter((v) => v.giftId === giftId).sort((a, b) => b.at - a.at).slice(0, 1000); },
    /** Replies the birthday person sends back from the Gifts section. Removed with their gift. */
    async addResponse(r) { const db = load(); db.responses.push(r); save(db); },
    async countResponses(giftId) { return load().responses.filter((r) => r.giftId === giftId).length; },
    async listResponses(giftId) { return load().responses.filter((r) => r.giftId === giftId).sort((a, b) => b.at - a.at).slice(0, 1000); },
    async addReport(r) { const db = load(); db.reports.push(r); save(db); },
    /** Bytes stored by all gifts (local development: size of the uploads folder). */
    async usage() {
      let total = 0;
      const walk = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const f = path.join(d, e.name); if (e.isDirectory()) walk(f); else total += fs.statSync(f).size; } };
      try { walk(uploads); } catch {}
      return total;
    },
    async check() { return { database: 'ok (local files)', photos: 'ok (local files)', visits: 'ok (local files)', replies: 'ok (local files)' }; },
    async listReports() { return load().reports.slice(-200).reverse(); },
  };
}
