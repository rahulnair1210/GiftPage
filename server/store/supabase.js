import { isId, isSlug } from '../util.js';
// Production store: Supabase Postgres (table `gifts`, `reports`) + Supabase Storage (public bucket).
// Only the server talks to Supabase, with the service-role key. Row level security stays on with no
// policies, so the public anon key can't read anything.
const toRow = (g) => {
  const r = {};
  const map = { id: 'id', editKeyHash: 'edit_key_hash', status: 'status', slug: 'slug', pendingSlug: 'pending_slug', config: 'config',
    email: 'email', phone: 'phone', amount: 'amount', currency: 'currency', orderId: 'order_id', paymentId: 'payment_id',
    photoPaths: 'photo_paths', disabledReason: 'disabled_reason' };
  const times = { unlockAt: 'unlock_at', paidAt: 'paid_at', emailedAt: 'emailed_at', expiresAt: 'expires_at', createdAt: 'created_at', updatedAt: 'updated_at' };
  for (const [k, c] of Object.entries(map)) if (k in g) r[c] = g[k];
  for (const [k, c] of Object.entries(times)) if (k in g) r[c] = g[k] == null ? null : new Date(g[k]).toISOString();
  return r;
};
const ms = (v) => (v ? new Date(v).getTime() : null);
const fromRow = (r) => r && ({
  id: r.id, editKeyHash: r.edit_key_hash, status: r.status, slug: r.slug, pendingSlug: r.pending_slug, config: r.config,
  email: r.email, phone: r.phone, amount: r.amount, currency: r.currency, orderId: r.order_id, paymentId: r.payment_id,
  photoPaths: r.photo_paths || [], disabledReason: r.disabled_reason,
  unlockAt: ms(r.unlock_at), paidAt: ms(r.paid_at), emailedAt: ms(r.emailed_at), expiresAt: ms(r.expires_at),
  createdAt: ms(r.created_at), updatedAt: ms(r.updated_at),
});

export async function createSupabaseStore(cfg) {
  const { createClient } = await import('@supabase/supabase-js');
  // We never use Supabase Realtime, but supabase-js sets it up anyway and, on Node versions without a
  // built-in WebSocket (Node 20), crashes. Hand it an inert stand-in there so the database and storage work.
  const NoRealtime = class { constructor() { throw new Error('Realtime is not used by this app.'); } };
  const sb = createClient(cfg.supabase.url, cfg.supabase.serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    ...(typeof globalThis.WebSocket === 'undefined' ? { realtime: { transport: NoRealtime } } : {}),
  });
  const bucket = cfg.supabase.bucket;
  const check = ({ data, error }) => { if (error) { const e = new Error(error.message); e.code = error.code; throw e; } return data; };

  return {
    kind: 'supabase',
    photoPrefix: `${cfg.supabase.url}/storage/v1/object/public/${bucket}/`,
    async createGift(rec) { return fromRow(check(await sb.from('gifts').insert(toRow(rec)).select().single())); },
    async getGift(id) { if (!isId(id)) return null; return fromRow(check(await sb.from('gifts').select('*').eq('id', id).maybeSingle())); },
    async getBySlug(slug) { if (!isSlug(slug)) return null; return fromRow(check(await sb.from('gifts').select('*').eq('slug', slug).maybeSingle())); },
    async getByOrderId(orderId) { return fromRow(check(await sb.from('gifts').select('*').eq('order_id', orderId).maybeSingle())); },
    async updateGift(id, patch) {
      const res = await sb.from('gifts').update(toRow(patch)).eq('id', id).select().maybeSingle();
      if (res.error && res.error.code === '23505') { const e = new Error('slug taken'); e.code = 'SLUG_TAKEN'; throw e; }
      return fromRow(check(res));
    },
    async slugTaken(slug, exceptId, pendingSince) {
      const live = check(await sb.from('gifts').select('id').eq('slug', slug).neq('id', exceptId).limit(1));
      if (live.length) return true;
      const held = check(await sb.from('gifts').select('id').eq('pending_slug', slug).eq('status', 'pending')
        .gt('updated_at', new Date(pendingSince).toISOString()).neq('id', exceptId).limit(1));
      return held.length > 0;
    },
    async savePhoto(giftId, buf, ext) {
      const name = crypto.randomUUID().replace(/-/g, '').slice(0, 16) + '.' + ext;
      const p = `${giftId}/${name}`;
      check(await sb.storage.from(bucket).upload(p, buf, { contentType: ext === 'png' ? 'image/png' : ext === 'webp' ? 'image/webp' : 'image/jpeg', upsert: false, cacheControl: '31536000' }));
      return { url: `${cfg.supabase.url}/storage/v1/object/public/${bucket}/${p}`, path: p };
    },
    /** A one-time upload link so the browser sends a large file (the song) straight to Supabase Storage. */
    async signedUpload(giftId, ext) {
      const name = crypto.randomUUID().replace(/-/g, '').slice(0, 16) + '.' + ext;
      const p = `${giftId}/${name}`;
      const data = check(await sb.storage.from(bucket).createSignedUploadUrl(p));
      return { uploadUrl: data.signedUrl, url: `${cfg.supabase.url}/storage/v1/object/public/${bucket}/${p}`, path: p,
        headers: { 'x-upsert': 'false', 'cache-control': 'max-age=31536000' } };
    },
    async deletePhotos(paths) { if (paths.length) check(await sb.storage.from(bucket).remove(paths)); },
    async deleteGift(id) {
      if (!isId(id)) return;
      const files = check(await sb.storage.from(bucket).list(id, { limit: 1000 }));
      if (files.length) check(await sb.storage.from(bucket).remove(files.map((f) => `${id}/${f.name}`)));
      check(await sb.from('gifts').delete().eq('id', id));
    },
    async findExpired(now, draftCutoff) {
      const drafts = check(await sb.from('gifts').select('id').neq('status', 'paid').lt('updated_at', new Date(draftCutoff).toISOString()).limit(500));
      const paid = check(await sb.from('gifts').select('id').eq('status', 'paid').lt('expires_at', new Date(now).toISOString()).limit(500));
      return [...drafts, ...paid].map((r) => r.id);
    },
    /** Visit log (table `visits`, see supabase/visits.sql). Rows are removed with their gift. */
    async addVisit(v) {
      check(await sb.from('visits').insert({ gift_id: v.giftId, event: v.event, device: v.device, os: v.os, browser: v.browser, location: v.location || null, country: v.country || null, created_at: new Date(v.at).toISOString() }));
    },
    async recentVisit(giftId, event, device, since) {
      if (!isId(giftId)) return false;
      const rows = check(await sb.from('visits').select('id').eq('gift_id', giftId).eq('event', event).eq('device', device).gt('created_at', new Date(since).toISOString()).limit(1));
      return rows.length > 0;
    },
    /** Record how far a device scrolled onto its latest visit row (prefer the 'open' row). */
    async setVisitProgress(giftId, device, page, pages, since) {
      if (!isId(giftId)) return;
      const rows = check(await sb.from('visits').select('id,event,page').eq('gift_id', giftId).eq('device', device).gt('created_at', new Date(since).toISOString()).order('created_at', { ascending: false }).limit(50));
      if (!rows.length) return;
      const row = rows.find((r) => r.event === 'open') || rows[0];
      check(await sb.from('visits').update({ page: Math.max(row.page || 0, page), pages: pages || null }).eq('id', row.id));
    },
    async countVisits(giftId) {
      if (!isId(giftId)) return 0;
      const { count, error } = await sb.from('visits').select('id', { count: 'exact', head: true }).eq('gift_id', giftId);
      if (error) throw new Error(error.message);
      return count || 0;
    },
    async listVisits(giftId) {
      if (!isId(giftId)) return [];
      const rows = check(await sb.from('visits').select('event,device,os,browser,location,country,page,pages,created_at').eq('gift_id', giftId).order('created_at', { ascending: false }).limit(1000));
      return rows.map((r) => ({ event: r.event, device: r.device, os: r.os, browser: r.browser, location: r.location || '', country: r.country || '', page: r.page || 0, pages: r.pages || 0, at: new Date(r.created_at).getTime() }));
    },
    /** Replies the birthday person sends back (table `responses`, see supabase/responses.sql). Removed with their gift. */
    async addResponse(r) {
      check(await sb.from('responses').insert({ gift_id: r.giftId, choices: r.choices || [], note: r.note || null, created_at: new Date(r.at).toISOString() }));
    },
    async countResponses(giftId) {
      if (!isId(giftId)) return 0;
      const { count, error } = await sb.from('responses').select('id', { count: 'exact', head: true }).eq('gift_id', giftId);
      if (error) throw new Error(error.message);
      return count || 0;
    },
    async listResponses(giftId) {
      if (!isId(giftId)) return [];
      const rows = check(await sb.from('responses').select('choices,note,created_at').eq('gift_id', giftId).order('created_at', { ascending: false }).limit(1000));
      return rows.map((r) => ({ choices: r.choices || [], note: r.note || '', at: new Date(r.created_at).getTime() }));
    },
    async addReport(r) { check(await sb.from('reports').insert({ slug: r.slug, reason: r.reason, details: r.details, created_at: new Date(r.createdAt).toISOString() })); },
    /** Setup check for /api/health: plain-language reasons when the database or bucket isn't reachable. */
    /** Bytes stored in the bucket, via the gift_storage_used() SQL function (supabase/music.sql). null if not installed. */
    async usage() {
      const { data, error } = await sb.rpc('gift_storage_used', { p_bucket: bucket });
      if (error) return null;
      return Number(data) || 0;
    },
    async check() {
      const out = { database: 'ok', photos: 'ok' };
      const d = await sb.from('gifts').select('id').limit(1);
      if (d.error) out.database = /does not exist|relation/i.test(d.error.message) ? 'The gifts table is missing. Run supabase/schema.sql in the Supabase SQL Editor.'
        : /invalid api key|jwt|unauthorized|apikey/i.test(d.error.message) ? 'Supabase rejected the key. SUPABASE_SERVICE_ROLE_KEY must be the secret key (sb_secret_...), not the publishable one.'
        : d.error.message;
      const probe = `_health/${Date.now()}.txt`;
      const u = await sb.storage.from(bucket).upload(probe, Buffer.from('ok'), { contentType: 'text/plain', upsert: true });
      if (u.error) out.photos = /not found/i.test(u.error.message) ? `The "${bucket}" bucket is missing. Run supabase/schema.sql, or create a public bucket with that name.`
        : /row-level security|unauthorized|invalid/i.test(u.error.message) ? 'Supabase refused the upload. SUPABASE_SERVICE_ROLE_KEY must be the secret key (sb_secret_...), not the publishable one.'
        : u.error.message;
      else await sb.storage.from(bucket).remove([probe]);
      const b = await sb.storage.getBucket(bucket);
      const types = b.data?.allowed_mime_types;
      const vt = await sb.from('visits').select('id').limit(1);
      out.visits = !vt.error ? 'ok' : /does not exist|relation|schema cache/i.test(vt.error.message) ? 'The visits table is missing. Run supabase/visits.sql in the Supabase SQL Editor.' : vt.error.message;
      const rt = await sb.from('responses').select('id').limit(1);
      out.replies = !rt.error ? 'ok' : /does not exist|relation|schema cache/i.test(rt.error.message) ? 'The replies table is missing. Run supabase/responses.sql in the Supabase SQL Editor.' : rt.error.message;
      out.music = b.error ? 'not checked' : (!types || types.includes('audio/mpeg')) ? 'ok'
        : 'Songs are blocked by the bucket settings. Run supabase/music.sql in the Supabase SQL Editor.';
      return out;
    },
    async listReports() { return check(await sb.from('reports').select('*').order('created_at', { ascending: false }).limit(200)); },
  };
}
