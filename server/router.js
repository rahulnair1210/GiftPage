// One web-standard handler for every /api route. Used by api/index.js on Vercel and by dev-server.js locally.
import { config } from './config.js';
import { getStore } from './store/index.js';
import { HttpError, fail, json, newId, newKey, sha256, safeEqual, hmacHex, readJson, normalizeSlug, slugProblem, isEmail, cleanPhone, isId, isSlug, safeDecode } from './util.js';
import { sanitizeConfig, photosIn } from './sanitize.js';
import { unlockInfo } from './time.js';
import { describeDevice, describeLocation } from './device.js';
import { paymentMode, createOrder, verifyCheckout, verifyWebhook } from './payments.js';
import { sendEmail, liveEmail } from './email.js';

const PENDING_HOLD_MS = 20 * 60_000; // a link name is held this long while someone is paying
const IMAGE_TYPES = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };

const routes = [];
const route = (method, pattern, fn) => routes.push({ method, re: new RegExp('^' + pattern.replace(/:(\w+)/g, '(?<$1>[^/]+)') + '$'), fn });

// ---------- storage space ----------
let usageCache = { at: 0, bytes: null };
const mb = (b) => (b / 1048576).toFixed(b < 10485760 ? 1 : 0);
/** Refuses an upload that would take total storage past STORAGE_LIMIT_MB. Fails open if usage can't be measured. */
async function ensureSpace(ctx, size) {
  const limit = ctx.cfg.storageLimitMb * 1048576;
  if (Date.now() - usageCache.at > 60_000 || usageCache.bytes == null) {
    let bytes = null;
    try { bytes = await ctx.store.usage(); } catch (e) { console.error('Storage usage check failed', e); }
    usageCache = { at: Date.now(), bytes };
  }
  if (usageCache.bytes == null) return;
  if (usageCache.bytes + size > limit) {
    console.error(`Storage full: ${mb(usageCache.bytes)} MB used of ${ctx.cfg.storageLimitMb} MB`);
    fail(507, `There isn't enough storage space left for this upload (${mb(usageCache.bytes)} MB of ${ctx.cfg.storageLimitMb} MB used). Please contact the site owner.`);
  }
  usageCache.bytes += size; // count it straight away so quick back-to-back uploads add up
}

// ---------- helpers ----------
// ---------- private site: only someone with BUILDER_PASSWORD can create or edit gifts ----------
const builderToken = (cfg) => hmacHex(cfg.builderPassword, 'giftpage-builder-v1'); // changes if the password changes
function requireBuilder(ctx) {
  if (!ctx.cfg.privateSite) return;
  if (!ctx.cfg.builderPassword) fail(503, 'This site is private but BUILDER_PASSWORD is not set. Add it in Netlify and redeploy.');
  const got = ctx.request.headers.get('x-builder-key') || '';
  if (!got || !safeEqual(got, builderToken(ctx.cfg))) fail(401, 'Enter the builder password to continue.', { needLogin: true });
}
async function ownGift(ctx, id) {
  requireBuilder(ctx);
  if (!isId(id)) fail(404, "We couldn't find that gift, or the edit link is incomplete."); // never send a malformed id to the database
  const gift = await ctx.store.getGift(id);
  const key = ctx.request.headers.get('x-edit-key') || '';
  if (!gift || !key || !safeEqual(sha256(key), gift.editKeyHash)) fail(404, "We couldn't find that gift, or the edit link is incomplete.");
  return gift;
}
const giftUrl = (cfg, slug) => `${cfg.siteUrl}/g/${slug}`;
const editUrl = (cfg, id, key) => `${cfg.siteUrl}/create?id=${id}&key=${encodeURIComponent(key)}`;
function opensText(gift) {
  const u = unlockInfo(gift.config?.unlock);
  if (!u || u.serverAt <= Date.now()) return 'It can be opened right away.';
  return `It stays behind a countdown until 12:00 AM on ${u.long} (${u.zone}).`;
}
function ownerView(cfg, gift) {
  return {
    id: gift.id, status: gift.status, slug: gift.slug || null, url: gift.slug ? giftUrl(cfg, gift.slug) : null,
    config: gift.config, email: gift.email || '', phone: gift.phone || '', paidAt: gift.paidAt || null, updatedAt: gift.updatedAt,
  };
}
/** When a published gift is deleted. null = never (KEEP_DAYS=0). */
const expiryFrom = (cfg, opens) => (cfg.keepDays ? opens + cfg.keepDays * 86400_000 : null);
async function markPaid(ctx, gift, { orderId, paymentId }) {
  if (gift.status === 'paid') return gift;
  const now = Date.now();
  const u = unlockInfo(gift.config?.unlock);
  const opens = Math.max(now, u?.serverAt || 0);
  let slug = gift.pendingSlug || normalizeSlug(gift.config?.name) || gift.id.slice(0, 8);
  const patch = { status: 'paid', orderId, paymentId, paidAt: now, updatedAt: now, expiresAt: expiryFrom(ctx.cfg, opens), pendingSlug: null };
  for (let attempt = 0; attempt < 4; attempt++) {
    try { return await ctx.store.updateGift(gift.id, { ...patch, slug }); }
    catch (e) {
      if (e.code !== 'SLUG_TAKEN') throw e;
      slug = `${(gift.pendingSlug || 'gift').slice(0, 34)}-${Math.random().toString(36).slice(2, 6)}`; // someone beat them to it
    }
  }
  fail(500, 'Could not publish the gift. Please contact support.');
}
async function sendLiveEmail(ctx, gift, key) {
  if (!gift.email) return;
  const mail = liveEmail(ctx.cfg, { name: gift.config?.name, giftUrl: giftUrl(ctx.cfg, gift.slug), editUrl: editUrl(ctx.cfg, gift.id, key), opensText: opensText(gift) });
  await sendEmail(ctx.cfg, { to: gift.email, ...mail });
  await ctx.store.updateGift(gift.id, { emailedAt: Date.now() });
}
function bearer(ctx, secret) {
  const h = ctx.request.headers.get('authorization') || '';
  if (!secret || !safeEqual(h, `Bearer ${secret}`)) fail(401, 'Not allowed.');
}

// ---------- public config ----------
route('GET', 'health', async (ctx) => {
  let checks;
  try { checks = await ctx.store.check(); } catch (e) { checks = { database: String(e.message || e), photos: 'not checked' }; }
  const ok = checks.database.startsWith('ok') && checks.photos.startsWith('ok');
  let storage = 'not measured';
  try {
    const used = await ctx.store.usage();
    storage = used == null ? 'Run supabase/music.sql to turn on the storage check.' : `${mb(used)} MB of ${ctx.cfg.storageLimitMb} MB used (${Math.round(used / (ctx.cfg.storageLimitMb * 1048576) * 100)}%)`;
  } catch {}
  const site = !ctx.cfg.privateSite ? 'public' : ctx.cfg.builderPassword ? 'private (builder needs the password)' : 'private, but BUILDER_PASSWORD is not set, so nobody can use the builder';
  return json({ ok, store: ctx.store.kind, payments: paymentMode(ctx.cfg), site, ...checks, storage }, ok ? 200 : 500);
});
route('GET', 'config', async (ctx) => json({
  brand: ctx.cfg.brand, priceInr: ctx.cfg.priceInr, currency: ctx.cfg.currency,
  payments: paymentMode(ctx.cfg), razorpayKeyId: paymentMode(ctx.cfg) === 'razorpay' ? ctx.cfg.razorpay.keyId : null,
  photoPrefix: ctx.store.photoPrefix, maxPhotos: ctx.cfg.limits.maxPhotos, private: ctx.cfg.privateSite,
  maxVideoMb: Math.round(ctx.cfg.limits.maxVideoBytes / 1048576),
}));

// ---------- drafts ----------
route('POST', 'builder-login', async (ctx) => {
  if (!ctx.cfg.privateSite) return json({ ok: true, token: null });
  if (!ctx.cfg.builderPassword) fail(503, 'This site is private but BUILDER_PASSWORD is not set. Add it in Netlify and redeploy.');
  const body = await readJson(ctx.request, 1000);
  await new Promise((r) => setTimeout(r, 400)); // slows down guessing
  if (!safeEqual(String(body.password || ''), ctx.cfg.builderPassword)) fail(401, "That password isn't right.", { needLogin: true });
  return json({ ok: true, token: builderToken(ctx.cfg) });
});
route('POST', 'gifts', async (ctx) => {
  requireBuilder(ctx);
  const body = await readJson(ctx.request, ctx.cfg.limits.maxConfigBytes);
  const id = newId(), key = newKey(), now = Date.now();
  const cfg = sanitizeConfig(body.config, ctx.store.photoPrefix);
  await ctx.store.createGift({ id, editKeyHash: sha256(key), status: 'draft', slug: null, pendingSlug: null, config: cfg, unlockAt: unlockInfo(cfg.unlock)?.serverAt ?? null,
    email: null, phone: null, amount: null, currency: 'INR', orderId: null, paymentId: null, photoPaths: [], paidAt: null, emailedAt: null, expiresAt: null, createdAt: now, updatedAt: now, disabledReason: null });
  return json({ id, key }, 201);
});
route('GET', 'gifts/:id', async (ctx, p) => json({ gift: ownerView(ctx.cfg, await ownGift(ctx, p.id)) }));
route('PUT', 'gifts/:id', async (ctx, p) => {
  const gift = await ownGift(ctx, p.id);
  if (gift.status === 'disabled') fail(403, 'This gift was taken down and can no longer be edited.');
  const body = await readJson(ctx.request, ctx.cfg.limits.maxConfigBytes);
  const cfg = sanitizeConfig(body.config, ctx.store.photoPrefix);
  const now = Date.now();
  const patch = { config: cfg, unlockAt: unlockInfo(cfg.unlock)?.serverAt ?? null, updatedAt: now };
  if (gift.status === 'paid') { const u = unlockInfo(cfg.unlock); patch.expiresAt = expiryFrom(ctx.cfg, Math.max(gift.paidAt || now, u?.serverAt || 0)); }
  // photos that were removed from the gift get deleted from storage
  // (uploads get a 10-minute grace period so an autosave that raced an upload can't delete the new photo)
  const used = new Set(photosIn(cfg).map((u) => u.slice(ctx.store.photoPrefix.length)));
  const isOrphan = (e) => !used.has(e.p) && now - e.t > 10 * 60_000;
  const orphans = (gift.photoPaths || []).filter(isOrphan).map((e) => e.p);
  if (orphans.length) { await ctx.store.deletePhotos(orphans); patch.photoPaths = gift.photoPaths.filter((e) => !isOrphan(e)); }
  await ctx.store.updateGift(gift.id, patch);
  return json({ ok: true, updatedAt: now, removedPhotos: orphans.length });
});
route('DELETE', 'gifts/:id', async (ctx, p) => {
  const gift = await ownGift(ctx, p.id);
  await ctx.store.deleteGift(gift.id);
  return json({ ok: true });
});

// ---------- photos ----------
route('POST', 'gifts/:id/photos', async (ctx, p) => {
  const gift = await ownGift(ctx, p.id);
  const type = (ctx.request.headers.get('content-type') || '').split(';')[0].trim();
  const ext = IMAGE_TYPES[type];
  if (!ext) fail(415, 'Upload a JPEG, PNG or WebP image.');
  if ((gift.photoPaths || []).length >= ctx.cfg.limits.maxPhotos) fail(409, `A gift can hold up to ${ctx.cfg.limits.maxPhotos} photos. Remove some to add more.`);
  const buf = Buffer.from(await ctx.request.arrayBuffer());
  if (!buf.length) fail(400, 'The photo was empty.');
  if (buf.length > ctx.cfg.limits.maxUploadBytes) fail(413, 'That photo is too large. Try a smaller one.');
  await ensureSpace(ctx, buf.length);
  const saved = await ctx.store.savePhoto(gift.id, buf, ext);
  await ctx.store.updateGift(gift.id, { photoPaths: [...(gift.photoPaths || []), { p: saved.path, t: Date.now() }], updatedAt: Date.now() });
  return json({ url: saved.url }, 201);
});

// ---------- background song ----------
const AUDIO_TYPES = { 'audio/mpeg': 'mp3', 'audio/mp3': 'mp3', 'audio/mp4': 'm4a', 'audio/x-m4a': 'm4a', 'audio/aac': 'aac', 'audio/ogg': 'ogg', 'audio/webm': 'webm' };
route('POST', 'gifts/:id/music-upload', async (ctx, p) => {
  const gift = await ownGift(ctx, p.id);
  const body = await readJson(ctx.request, 2000);
  const type = String(body.type || '').toLowerCase();
  const ext = AUDIO_TYPES[type];
  if (!ext) fail(415, 'Use an MP3, M4A, AAC or OGG song file.');
  const size = +body.size || 0;
  if (!size) fail(400, 'That song file is empty.');
  if (size > ctx.cfg.limits.maxSongBytes) fail(413, `That song is too large. The limit is ${Math.round(ctx.cfg.limits.maxSongBytes / 1048576)} MB. An MP3 of a normal song is usually 3 to 8 MB.`);
  await ensureSpace(ctx, size);
  const up = await ctx.store.signedUpload(gift.id, ext);
  await ctx.store.updateGift(gift.id, { photoPaths: [...(gift.photoPaths || []), { p: up.path, t: Date.now() }], updatedAt: Date.now() });
  return json({ uploadUrl: up.uploadUrl, url: up.url, headers: { 'content-type': type === 'audio/mp3' ? 'audio/mpeg' : type, ...up.headers } }, 201);
});
// ---------- glimpse videos (large files go straight to storage, like the song) ----------
const VIDEO_TYPES = { 'video/mp4': 'mp4', 'video/webm': 'webm', 'video/quicktime': 'mov' };
route('POST', 'gifts/:id/video-upload', async (ctx, p) => {
  const gift = await ownGift(ctx, p.id);
  const body = await readJson(ctx.request, 2000);
  const type = String(body.type || '').toLowerCase();
  const ext = VIDEO_TYPES[type];
  if (!ext) fail(415, 'Use an MP4, WebM or MOV video.');
  const size = +body.size || 0;
  if (!size) fail(400, 'That video file is empty.');
  if (size > ctx.cfg.limits.maxVideoBytes) fail(413, `That video is too large. The limit is ${Math.round(ctx.cfg.limits.maxVideoBytes / 1048576)} MB.`);
  if ((gift.photoPaths || []).length >= ctx.cfg.limits.maxPhotos) fail(409, `A gift can hold up to ${ctx.cfg.limits.maxPhotos} photos and videos. Remove some to add more.`);
  await ensureSpace(ctx, size);
  const up = await ctx.store.signedUpload(gift.id, ext);
  await ctx.store.updateGift(gift.id, { photoPaths: [...(gift.photoPaths || []), { p: up.path, t: Date.now() }], updatedAt: Date.now() });
  return json({ uploadUrl: up.uploadUrl, url: up.url, headers: { 'content-type': type, ...up.headers } }, 201);
});
// Local development only: stands in for Supabase's upload link.
route('PUT', 'local-upload/:gid/:name', async (ctx, p) => {
  if (ctx.store.kind !== 'local') fail(404, 'Not found');
  if (!isId(p.gid) || !/^[A-Za-z0-9_-]{6,40}\.(mp3|m4a|aac|ogg|webm|mp4|mov)$/.test(p.name)) fail(403, 'That upload link is not valid.');
  const gift = await ctx.store.getGift(p.gid);
  if (!gift || !(gift.photoPaths || []).some((e) => e.p === `${p.gid}/${p.name}`)) fail(403, 'That upload link is not valid.');
  const buf = Buffer.from(await ctx.request.arrayBuffer());
  if (buf.length > ctx.cfg.limits.maxVideoBytes) fail(413, 'Too large.');
  await ctx.store.writeUpload(p.gid, p.name, buf);
  return json({ ok: true });
});

// ---------- link names ----------
route('GET', 'slugs/:slug', async (ctx, p) => {
  const slug = normalizeSlug(safeDecode(p.slug) ?? '');
  const problem = slugProblem(slug);
  if (problem) return json({ slug, available: false, reason: problem });
  const except = new URL(ctx.request.url).searchParams.get('gift') || '';
  const taken = await ctx.store.slugTaken(slug, except, Date.now() - PENDING_HOLD_MS);
  return json({ slug, available: !taken, reason: taken ? 'That link is already taken. Try adding a number or a word.' : null });
});

// ---------- checkout ----------
route('POST', 'gifts/:id/checkout', async (ctx, p) => {
  const gift = await ownGift(ctx, p.id);
  if (gift.status === 'paid') return json({ alreadyPaid: true, url: giftUrl(ctx.cfg, gift.slug) });
  if (gift.status === 'disabled') fail(403, 'This gift was taken down.');
  const body = await readJson(ctx.request, 5000);
  const slug = normalizeSlug(body.slug);
  const problem = slugProblem(slug);
  if (problem) fail(400, problem, { field: 'slug' });
  const free = paymentMode(ctx.cfg) === 'free';
  const email = String(body.email || '').trim();
  if (free ? email && !isEmail(email) : !isEmail(email)) fail(400, 'Enter a valid email address so we can send you the links.', { field: 'email' });
  if (await ctx.store.slugTaken(slug, gift.id, Date.now() - PENDING_HOLD_MS)) fail(409, 'That link is already taken. Try another.', { field: 'slug' });
  if (free) {
    // Free publishing: no order, publish straight away.
    await ctx.store.updateGift(gift.id, { pendingSlug: slug, email: email || null, phone: cleanPhone(body.phone), amount: 0, updatedAt: Date.now() });
    let live = await ctx.store.getGift(gift.id);
    live = await markPaid(ctx, live, { orderId: `free_${gift.id}`, paymentId: 'free' });
    if (live.email && !live.emailedAt) await sendLiveEmail(ctx, live, ctx.request.headers.get('x-edit-key'));
    return json({ mode: 'free', published: true, url: giftUrl(ctx.cfg, live.slug), slug: live.slug });
  }
  const amountPaise = ctx.cfg.priceInr * 100;
  const order = await createOrder(ctx.cfg, { amountPaise, receipt: gift.id.slice(0, 36), notes: { gift_id: gift.id, slug } });
  await ctx.store.updateGift(gift.id, { status: 'pending', pendingSlug: slug, email, phone: cleanPhone(body.phone), amount: amountPaise, orderId: order.id, updatedAt: Date.now() });
  return json({
    mode: paymentMode(ctx.cfg), orderId: order.id, amount: amountPaise, currency: 'INR', keyId: ctx.cfg.razorpay.keyId || null,
    name: ctx.cfg.brand, description: `Birthday gift page for ${gift.config?.name || 'someone special'}`, slug,
    prefill: { email, contact: cleanPhone(body.phone) },
  });
});
route('POST', 'gifts/:id/verify', async (ctx, p) => {
  let gift = await ownGift(ctx, p.id);
  const body = await readJson(ctx.request, 5000);
  if (gift.status !== 'paid') {
    if (!gift.orderId || body.orderId !== gift.orderId) fail(400, "That payment doesn't match this gift.");
    if (!verifyCheckout(ctx.cfg, body)) fail(400, "We couldn't confirm that payment. If money was taken, it will be matched automatically within a few minutes, or contact us.");
    gift = await markPaid(ctx, gift, { orderId: body.orderId, paymentId: body.paymentId || 'test' });
  }
  if (!gift.emailedAt) await sendLiveEmail(ctx, gift, ctx.request.headers.get('x-edit-key'));
  return json({ url: giftUrl(ctx.cfg, gift.slug), slug: gift.slug });
});
route('POST', 'gifts/:id/email', async (ctx, p) => {
  const gift = await ownGift(ctx, p.id);
  if (gift.status !== 'paid') fail(400, 'The gift is not published yet.');
  if (gift.emailedAt && Date.now() - gift.emailedAt < 120_000) fail(429, 'We just sent that email. Check your inbox and spam folder.');
  await sendLiveEmail(ctx, gift, ctx.request.headers.get('x-edit-key'));
  return json({ ok: true });
});

/* RAZORPAY: webhook (switched off; see server/payments.js to turn payments back on)
// Razorpay webhook: catches payments where the buyer closed the tab before we could confirm in the browser.
route('POST', 'webhooks/razorpay', async (ctx) => {
  const raw = await ctx.request.text();
  if (!verifyWebhook(ctx.cfg, raw, ctx.request.headers.get('x-razorpay-signature'))) fail(400, 'Bad signature.');
  const evt = JSON.parse(raw);
  if (evt.event === 'payment.captured' || evt.event === 'order.paid') {
    const pay = evt.payload?.payment?.entity || {};
    const orderId = pay.order_id || evt.payload?.order?.entity?.id;
    const gift = orderId && (await ctx.store.getByOrderId(orderId));
    if (gift && gift.status !== 'paid' && gift.status !== 'disabled') {
      if (gift.amount && pay.amount && pay.amount < gift.amount) { console.error('Underpaid order', orderId); return json({ ok: true }); }
      await markPaid(ctx, gift, { orderId, paymentId: pay.id || 'webhook' });
    }
  }
  return json({ ok: true });
});
RAZORPAY */

// ---------- the public gift ----------
/** What the renderer needs to show the countdown's date and time zone. */
const publicUnlock = (u) => (u ? { date: u.date, local: u.local, at: u.at, long: u.long, short: u.short, zone: u.zone } : null);
route('GET', 'view/:slug', async (ctx, p) => {
  const priv = ctx.cfg.privateSite;
  const slug = normalizeSlug(safeDecode(p.slug) ?? '');
  if (!isSlug(slug)) return json({ error: 'not_found', private: priv }, 404);
  const gift = await ctx.store.getBySlug(slug);
  if (!gift || gift.status === 'draft' || gift.status === 'pending') return json({ error: 'not_found', private: priv }, 404);
  if (gift.status === 'disabled') return json({ error: 'removed', private: priv }, 410);
  const now = Date.now();
  const c = gift.config || {};
  const u = unlockInfo(c.unlock);
  const pub = publicUnlock(u);
  if (u && now < u.serverAt) {
    // Locked: only what the countdown screen needs. No photos, no messages.
    return json({ locked: true, canSkip: !!ctx.cfg.skipPassword, private: priv, serverNow: now, gift: { name: c.name, unlock: pub, curtain: c.curtain, show: { curtain: true }, complete: false } });
  }
  return json({ locked: false, private: priv, serverNow: now, gift: { ...c, unlock: pub, complete: true } });
});
// "Skip the waiting": the right SKIP_PASSWORD releases a locked gift early.
route('POST', 'unlock', async (ctx) => {
  if (!ctx.cfg.skipPassword) fail(404, 'Not found');
  const body = await readJson(ctx.request, 1000);
  await new Promise((r) => setTimeout(r, 600)); // slows down guessing
  if (!safeEqual(String(body.password || '').trim(), ctx.cfg.skipPassword)) fail(401, "That password isn't right.");
  const slug = normalizeSlug(body.slug);
  const gift = isSlug(slug) ? await ctx.store.getBySlug(slug) : null;
  if (!gift || gift.status !== 'paid') fail(404, "We couldn't find that gift.");
  const c = gift.config || {};
  return json({ gift: { ...c, unlock: publicUnlock(unlockInfo(c.unlock)), complete: true } });
});
// ---------- visit log: when a gift link is opened, and on what kind of device ----------
// Records time, device type/model (when the browser shares it), system and browser. No IP address or location.
route('POST', 'visit', async (ctx) => {
  const body = await readJson(ctx.request, 2000);
  const slug = normalizeSlug(body.slug);
  const event = body.event === 'open' ? 'open' : 'view';
  if (!isSlug(slug)) return json({ ok: true });
  const gift = await ctx.store.getBySlug(slug);
  if (!gift || gift.status !== 'paid') return json({ ok: true });
  const hints = body.hints && typeof body.hints === 'object' ? body.hints : {};
  const d = describeDevice(ctx.request.headers.get('user-agent'), hints, ctx.request.headers);
  if (d.bot) return json({ ok: true });
  // "reach": how far this device scrolled; attach it to their existing open/view row instead of adding a line
  if (body.event === 'reach') {
    const page = Math.max(0, Math.min(999, Math.round(+body.page || 0)));
    const pages = Math.max(0, Math.min(999, Math.round(+body.pages || 0)));
    if (page > 0) { try { await ctx.store.setVisitProgress(gift.id, d.device, page, pages, Date.now() - 60 * 60_000); } catch (e) { console.error('Progress not saved:', e.message); } }
    return json({ ok: true });
  }
  const loc = describeLocation(ctx.geo, ctx.request.headers);   // approximate (IP-based), disclosed on the privacy page                                   // link previews and crawlers aren't visits
  try {
    const now = Date.now();
    if (await ctx.store.recentVisit(gift.id, event, d.device, now - 10 * 60_000)) return json({ ok: true }); // same device, last 10 min
    if ((await ctx.store.countVisits(gift.id)) >= 1000) return json({ ok: true });                           // cap per gift
    await ctx.store.addVisit({ giftId: gift.id, event, device: d.device, os: d.os, browser: d.browser, location: loc.location, country: loc.country, at: now });
  } catch (e) { console.error('Visit not logged:', e.message); }        // never break the gift because of the log
  return json({ ok: true });
});
route('GET', 'gifts/:id/visits', async (ctx, p) => {
  const gift = await ownGift(ctx, p.id);
  let visits = [], error = null;
  try { visits = await ctx.store.listVisits(gift.id); }
  catch (e) { error = /does not exist|relation|schema cache/i.test(e.message) ? 'Visit logging needs one setup step: run supabase/visits.sql in the Supabase SQL Editor.' : e.message; }
  return json({ visits, error });
});

// ---------- replies: what the birthday person sends back from the Gifts section ----------
route('POST', 'respond', async (ctx) => {
  const body = await readJson(ctx.request, 4000);
  const slug = normalizeSlug(body.slug);
  if (!isSlug(slug)) fail(404, "We couldn't find that gift.");
  const gift = await ctx.store.getBySlug(slug);
  if (!gift || gift.status !== 'paid') fail(404, "We couldn't find that gift.");
  const options = (gift.config?.gifts?.items || []);
  // keep only choices that match one of the gift's own options, so nothing arbitrary is stored and shown back
  const picked = Array.isArray(body.choices) ? body.choices.map((c) => String(c)).filter((c) => options.includes(c)).slice(0, 8) : [];
  const note = String(body.note || '').trim().slice(0, 500);
  if (!picked.length && !note.trim()) fail(400, 'Tick at least one option, or write a line.');
  try {
    if ((await ctx.store.countResponses(gift.id)) >= 1000) return json({ ok: true }); // cap per gift
    await ctx.store.addResponse({ giftId: gift.id, choices: picked, note, at: Date.now() });
  } catch (e) { console.error('Reply not saved:', e.message); fail(503, "We couldn't send that just now. Please try again."); }
  return json({ ok: true });
});
route('GET', 'gifts/:id/responses', async (ctx, p) => {
  const gift = await ownGift(ctx, p.id);
  let responses = [], error = null;
  try { responses = await ctx.store.listResponses(gift.id); }
  catch (e) { error = /does not exist|relation|schema cache/i.test(e.message) ? 'Replies need one setup step: run supabase/responses.sql in the Supabase SQL Editor.' : e.message; }
  return json({ responses, error });
});

route('POST', 'report', async (ctx) => {
  const body = await readJson(ctx.request, 4000);
  const slug = normalizeSlug(body.slug);
  if (!isSlug(slug)) fail(400, 'Missing gift link.');
  await ctx.store.addReport({ slug, reason: String(body.reason || '').slice(0, 60), details: String(body.details || '').slice(0, 1000), createdAt: Date.now() });
  return json({ ok: true });
});

// ---------- operations ----------
async function cleanup(cfg, store) {
  const now = Date.now();
  const ids = await store.findExpired(now, now - cfg.draftDays * 86400_000);
  for (const id of ids) await store.deleteGift(id);
  return ids.length;
}
/** Used by the Netlify scheduled function (Vercel calls the HTTP route below instead). */
export async function runCleanup() { const cfg = config(); return cleanup(cfg, await getStore(cfg)); }
route('GET', 'cron/cleanup', async (ctx) => {
  bearer(ctx, ctx.cfg.cronSecret);
  return json({ deleted: await cleanup(ctx.cfg, ctx.store) });
});
route('GET', 'admin/reports', async (ctx) => { bearer(ctx, ctx.cfg.adminToken); return json({ reports: await ctx.store.listReports() }); });
route('POST', 'admin/disable', async (ctx) => {
  bearer(ctx, ctx.cfg.adminToken);
  const body = await readJson(ctx.request, 2000);
  const slug = normalizeSlug(body.slug);
  const gift = isSlug(slug) ? await ctx.store.getBySlug(slug) : null;
  if (!gift) fail(404, 'No gift with that link.');
  await ctx.store.updateGift(gift.id, { status: body.enable ? 'paid' : 'disabled', disabledReason: body.enable ? null : String(body.reason || 'Removed').slice(0, 200), updatedAt: Date.now() });
  return json({ ok: true, status: body.enable ? 'paid' : 'disabled' });
});

/** Plain-language reason for a failed connection to Supabase. */
function setupHint(e) {
  const m = String(e && e.message || e);
  if (/WebSocket/i.test(m)) return 'The server is on an old Node.js version. Upload the latest netlify.toml (NODE_VERSION = "22") and server/store/supabase.js, then redeploy with "Deploy project without cache".';
  if (/supabaseUrl|valid HTTP|Invalid URL/i.test(m)) return 'SUPABASE_URL is not a valid address. It should look like https://abcdefgh.supabase.co (nothing after .co).';
  if (/supabaseKey|key is required/i.test(m)) return 'SUPABASE_SERVICE_ROLE_KEY is empty. Paste your Supabase secret key (sb_secret_...).';
  return 'Could not connect to Supabase: ' + m;
}

// ---------- entry point ----------
export async function handle(request, geo) {
  try {
    const url = new URL(request.url);
    const path = (url.searchParams.get('path') ?? url.pathname.replace(/^\/api\/?/, '')).replace(/^\/+|\/+$/g, '');
    const cfg = config();
    // Hosted (Vercel/Netlify) file systems are read-only, so local file storage only runs under dev-server.js.
    if (!process.env.GIFTPAGE_LOCAL && !(cfg.supabase.url && cfg.supabase.serviceKey)) fail(503, 'Storage is not set up. Add SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.');
    let store;
    try { store = await getStore(cfg); }
    catch (e) {
      console.error('Could not connect to storage:', e);
      if (path === 'health') return json({ ok: false, store: 'supabase', payments: paymentMode(cfg), database: setupHint(e), photos: 'not checked' }, 500);
      fail(503, "The site can't reach its storage right now. If you run this site, open /api/health to see why.");
    }
    const ctx = { request, cfg, store, geo };
    for (const r of routes) {
      const m = path.match(r.re);
      if (m && r.method === request.method) return await r.fn(ctx, m.groups || {});
    }
    return json({ error: 'Not found' }, 404);
  } catch (e) {
    if (e instanceof HttpError) return json({ error: e.message, ...e.extra }, e.status);
    console.error(e);
    return json({ error: 'Something went wrong on our side. Please try again.' }, 500);
  }
}
