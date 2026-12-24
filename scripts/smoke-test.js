// End-to-end check of the API against a running server (local test mode by default).
//   npm run dev            (in one terminal, with TEST_PAYMENTS=true)
//   npm test               (in another)
// Against a deployed site that uses real Razorpay, the payment steps are skipped.
import { photosIn } from '../server/sanitize.js';

const base = (process.env.SITE_URL || 'http://localhost:3000').replace(/\/$/, '');
let passed = 0, failed = 0;
const ok = (cond, label, extra) => { if (cond) { passed++; console.log('  ✓', label); } else { failed++; console.log('  ✗', label, extra ?? ''); } };
let builderKey = '';
// --- visit log ---
async function visitChecks(slug) {
  const iphone = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1';
  const pixel = 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36';
  const post = (ua, body, geo) => fetch(`${base}/api/visit`, { method: 'POST', headers: { 'content-type': 'application/json', 'user-agent': ua, ...(geo || {}) }, body: JSON.stringify(body) });
  await post(iphone, { slug, event: 'view' }, { 'x-vercel-ip-city': 'Mumbai', 'x-vercel-ip-country-region': 'MH', 'x-vercel-ip-country': 'IN' });
  await post(iphone, { slug, event: 'view' });                                    // same device again: counted once
  await post(iphone, { slug, event: 'open' });
  await post(pixel, { slug, event: 'view', hints: { model: 'Pixel 9', platform: 'Android', platformVersion: '15.0.0' } });
  await post('Mozilla/5.0 (compatible; Googlebot/2.1)', { slug, event: 'view' });  // crawler: ignored
  await post(iphone, { slug: "x' OR 1=1--", event: 'view' });                      // junk link: ignored
  const vl = await call('GET', `gifts/${id}/visits`, { key });
  const v = vl.data.visits || [];
  ok(vl.status === 200 && v.length === 3, `visit log records 3 visits (${v.map((x) => x.event + ': ' + x.device).join(' | ')})`);
  ok(v.some((x) => x.device === 'iPhone' && x.os === 'iOS 18.1' && x.browser === 'Safari' && x.event === 'open'), 'visit log describes the iPhone and the gift being opened');
  ok(v.some((x) => x.device === 'Android phone (Pixel 9)' && x.os === 'Android 15'), 'visit log uses the phone model when the browser shares it');
  ok(v.some((x) => x.location === 'Mumbai, MH, India' && x.country === 'India'), `visit log records approximate location (${v.map((x) => x.location).filter(Boolean).join('; ') || 'none'})`);
  ok((await call('GET', `gifts/${id}/visits`, { key: 'wrong' })).status === 404, 'only the creator can see the visit log');
}
// --- replies from the Gifts section ---
async function replyChecks(slug) {
  const r1 = await call('POST', 'respond', { body: { slug, choices: ['A gift off my wishlist', 'made-up option'], note: '  Can we do brunch?  ' } });
  ok(r1.status === 200, 'birthday person can send a reply');
  const r2 = await call('POST', 'respond', { body: { slug, choices: ['Yes, I’ll celebrate'] } });
  ok(r2.status === 200, 'a reply with only ticked options works');
  ok((await call('POST', 'respond', { body: { slug, choices: [], note: '   ' } })).status === 400, 'an empty reply is refused');
  ok((await call('POST', 'respond', { body: { slug: "x' OR 1=1--", choices: ['x'] } })).status === 404, 'a reply to a junk link is refused');
  const rl = await call('GET', `gifts/${id}/responses`, { key });
  const rs = rl.data.responses || [];
  ok(rl.status === 200 && rs.length === 2, `replies are recorded (${rs.length})`);
  ok(rs.some((x) => x.note === 'Can we do brunch?' && x.choices.length === 1 && x.choices[0] === 'A gift off my wishlist'),
    'a reply keeps the trimmed note and only options that match the gift');
  ok(rs.every((x) => !x.choices.includes('made-up option')), 'made-up options are dropped from replies');
  ok((await call('GET', `gifts/${id}/responses`, { key: 'wrong' })).status === 404, 'only the creator can read the replies');
}
async function call(method, path, { key, body, raw, type } = {}) {
  const headers = {};
  if (builderKey) headers['x-builder-key'] = builderKey;
  if (key) headers['x-edit-key'] = key;
  if (body !== undefined && !raw) headers['content-type'] = 'application/json';
  if (type) headers['content-type'] = type;
  const r = await fetch(`${base}/api/${path}`, { method, headers, body: raw ? body : body !== undefined ? JSON.stringify(body) : undefined });
  return { status: r.status, data: await r.json().catch(() => ({})) };
}
const iso = (days) => { const d = new Date(Date.now() + days * 864e5); return d.toISOString().slice(0, 10); };
// a valid 1x1 PNG
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');

console.log(`\nTesting ${base}\n`);
// Checks the local code directly: uploads missing from photosIn() are deleted on the first save after 10 minutes.
const media = { photos: ['photo'], videos: ['video'], music: { src: 'song' }, puzzle: { photo: 'puzzle', surprise: 'surprise' },
  sketchbook: { cover: 'cover', photos: { 0: 'page' } }, galaxy: { astroPhoto: 'astro' } };
const kept = photosIn(media);
const missing = ['photo', 'video', 'song', 'puzzle', 'surprise', 'cover', 'page', 'astro'].filter((u) => !kept.includes(u));
ok(!missing.length, 'clean-up keeps every photo, video and song still in use', `missing: ${missing.join(', ')}`);
const health = await call('GET', 'health');
ok(health.status === 200, `server is up (store: ${health.data.store}, payments: ${health.data.payments})`);
if (String(health.data.site || '').startsWith('private')) {
  const pw = process.env.BUILDER_PASSWORD;
  if (!pw) { console.log('  This site is private: run with BUILDER_PASSWORD=... npm test'); process.exit(1); }
  const anon = await call('POST', 'gifts', { body: { config: {} } });
  ok(anon.status === 401, 'private site: creating a gift without the password is refused');
  ok((await call('POST', 'builder-login', { body: { password: 'wrong-' + pw } })).status === 401, 'private site: wrong password is refused');
  const login = await call('POST', 'builder-login', { body: { password: pw } });
  ok(login.status === 200 && login.data.token, 'private site: the builder password works');
  builderKey = login.data.token;
}
const testMode = health.data.payments === 'test';
const freeMode = health.data.payments === 'free';

const created = await call('POST', 'gifts', { body: { config: { name: 'Smoke Test', unlock: { date: iso(3), tz: 'Asia/Kolkata' } } } });
ok(created.status === 201 && created.data.id && created.data.key, 'creates a draft with a private edit key');
const { id, key } = created.data;

ok((await call('GET', `gifts/${id}`, { key: 'wrong' })).status === 404, 'refuses the wrong edit key');

const up = await call('POST', `gifts/${id}/photos`, { key, raw: true, body: PNG, type: 'image/png' });
ok(up.status === 201 && up.data.url, 'uploads a photo');
ok((await call('POST', `gifts/${id}/photos`, { key, raw: true, body: Buffer.from('hello'), type: 'text/plain' })).status === 415, 'rejects non-images');

const cfg = { name: 'Smoke Test', photos: [up.data.url, 'javascript:alert(1)', 'https://evil.example/x.jpg'], unlock: { date: iso(3), tz: 'Asia/Kolkata' },
  gifts: { title: 'Your turn', items: ['A gift off my wishlist', 'Dinner, just us', 'Yes, I’ll celebrate'], allowText: true },
  chat: { contact: 'Sweet {name}', items: ['hi', '', 'happy birthday'] } };
ok((await call('PUT', `gifts/${id}`, { key, body: { config: cfg } })).status === 200, 'autosave works');
const got = await call('GET', `gifts/${id}`, { key });
ok(got.data.gift.config.photos.length === 1 && got.data.gift.config.photos[0] === up.data.url, 'keeps our photo URL, drops unsafe ones');
ok(got.data.gift.config.chat.items.length === 2, 'drops empty list items');

const slug = `smoke-${Date.now().toString(36)}`;
const avail = await call('GET', `slugs/${slug}?gift=${id}`);
ok(avail.data.available === true, 'link name is available');
ok((await call('GET', 'slugs/ad')).data.available === false, 'rejects too-short link names');
ok((await call('POST', `gifts/${id}/checkout`, { key, body: { slug, email: 'not-an-email' } })).status === 400, 'checkout requires a valid email');

if (freeMode) {
  const pub = await call('POST', `gifts/${id}/checkout`, { key, body: { slug } });
  ok(pub.status === 200 && pub.data.published && pub.data.url.endsWith(`/g/${slug}`), `free publishing works without email or payment (${pub.data.url})`);
  const locked = await call('GET', `view/${slug}`);
  ok(locked.data.locked === true && !('photos' in locked.data.gift), 'gift is locked before the date');
  const guess = await call('POST', 'unlock', { body: { slug, password: 'definitely-wrong' } });
  ok(locked.data.canSkip ? guess.status === 401 && !guess.data.gift : guess.status === 404, 'skipping the wait is refused without the right password');
  if (locked.data.canSkip && process.env.SKIP_PASSWORD) {
    const early = await call('POST', 'unlock', { body: { slug, password: process.env.SKIP_PASSWORD } });
    ok(early.status === 200 && early.data.gift.photos?.length === 1, 'the right password opens a locked gift early');
  }
  ok((await call('PUT', `gifts/${id}`, { key, body: { config: { ...cfg, unlock: { date: iso(-1), tz: 'Asia/Kolkata' } } } })).status === 200, 'can edit after publishing');
  ok((await call('GET', `view/${slug}`)).data.locked === false, 'opens once the date has started');
  await visitChecks(slug);
  await replyChecks(slug);
} else if (testMode) {
  const co = await call('POST', `gifts/${id}/checkout`, { key, body: { slug, email: 'buyer@example.com', phone: '+91 98765 43210' } });
  ok(co.status === 200 && co.data.orderId, 'checkout creates an order');
  const other = await call('POST', 'gifts', { body: { config: { name: 'Other' } } });
  const held = await call('GET', `slugs/${slug}?gift=${other.data.id}`);
  ok(held.data.available === false, 'link name is held while the first buyer pays');
  ok((await call('POST', `gifts/${id}/verify`, { key, body: { orderId: 'order_fake', paymentId: 'x', signature: 'y' } })).status === 400, 'rejects a payment for a different order');
  const v = await call('POST', `gifts/${id}/verify`, { key, body: { orderId: co.data.orderId, paymentId: 'pay_test_1', signature: 'test' } });
  ok(v.status === 200 && v.data.url.endsWith(`/g/${slug}`), `publishes at ${v.data.url}`);

  const locked = await call('GET', `view/${slug}`);
  ok(locked.data.locked === true, 'gift is locked before the date');
  ok(!('photos' in locked.data.gift) && !('chat' in locked.data.gift), 'locked response contains no photos or messages');

  ok((await call('PUT', `gifts/${id}`, { key, body: { config: { ...cfg, unlock: { date: iso(-1), tz: 'Asia/Kolkata' } } } })).status === 200, 'can edit after publishing');
  const open = await call('GET', `view/${slug}`);
  ok(open.data.locked === false && open.data.gift.photos?.length === 1 && open.data.gift.chat.items.length === 2, 'opens with photos and messages once the date has started');

  const co2 = await call('POST', `gifts/${other.data.id}/checkout`, { key: other.data.key, body: { slug, email: 'b@example.com' } });
  ok(co2.status === 409, 'a published link name cannot be taken by someone else');
  await call('DELETE', `gifts/${other.data.id}`, { key: other.data.key });

  ok((await call('POST', 'report', { body: { slug, reason: 'Something else', details: 'smoke test' } })).status === 200, 'visitors can report a gift');
  await visitChecks(slug);
  await replyChecks(slug);
} else {
  console.log('  – payment steps skipped (real payments are configured)');
}

// --- injection and malformed input: must be rejected cleanly (never a 500), and change nothing ---
const attacks = ["x' OR '1'='1", "1; DROP TABLE gifts;--", "../../etc/passwd", "x,or(status.eq.paid)"];
const statuses = [];
for (const a of attacks) {
  statuses.push((await call('GET', `gifts/${encodeURIComponent(a)}`, { key })).status);
  statuses.push((await call('PUT', `gifts/${encodeURIComponent(a)}`, { key, body: { config: {} } })).status);
  statuses.push((await call('GET', `view/${encodeURIComponent(a)}`)).status);
}
ok(statuses.every((st) => st === 404), 'SQL-injection style ids and links are refused with 404', statuses.join(','));
const badEnc = [(await call('GET', 'view/%E0%A4%A')).status, (await call('GET', 'slugs/%E0%A4%A')).status];
ok(badEnc.every((st) => st < 500), 'malformed links are refused cleanly, not with a server error', badEnc.join(','));
ok((await call('POST', 'report', { body: { slug: "x'; DROP TABLE reports;--", reason: "' OR 1=1 --" } })).status < 500, 'report with SQL in it is stored as plain text or refused');
ok((await call('GET', `gifts/${id}`, { key })).status === 200, 'the gift is still there after all the attacks');
const xss = await call('PUT', `gifts/${id}`, { key, body: { config: { ...cfg, name: '<img src=x onerror=alert(1)>', photos: ['javascript:alert(1)'] } } });
const xg = await call('GET', `gifts/${id}`, { key });
ok(xss.status === 200 && xg.data.gift.config.photos.length === 0, 'script URLs in photos are dropped');
// astronaut faces and the candle surprise: unsafe addresses dropped, numbers kept in range, older gifts unchanged
await call('PUT', `gifts/${id}`, { key, body: { config: { ...cfg, galaxy: { astroCount: 9, astroPhoto: 'javascript:alert(1)', astroFaces: [{ x: 5, y: -2, r: 99 }, { x: 'abc' }] },
  puzzle: { candles: true, surprise: 'https://evil.example/x.jpg', caption: 'Hi {name}' } } } });
const ag = (await call('GET', `gifts/${id}`, { key })).data.gift.config;
ok(ag.galaxy.astroCount === 2 && ag.galaxy.astroPhoto === '' && ag.galaxy.astroFaces[0].x === 1 && ag.galaxy.astroFaces[0].y === 0 && ag.galaxy.astroFaces[0].r === 0.5 && ag.galaxy.astroFaces[1].x === 0.65,
  'astronaut settings are clamped and unsafe photo addresses dropped');
ok(ag.puzzle.candles === true && ag.puzzle.surprise === '' && ag.puzzle.caption === 'Hi {name}', 'candle settings saved, outside photo address dropped');
await call('PUT', `gifts/${id}`, { key, body: { config: { ...cfg, show: { ending: true }, ending: { caption: 'More to come' }, music: { hideButton: true } } } });
const eg = (await call('GET', `gifts/${id}`, { key })).data.gift.config;
ok(eg.show.ending === true && eg.ending.caption === 'More to come' && eg.music.hideButton === true, 'closing glimpse and hidden song button are saved');
await call('PUT', `gifts/${id}`, { key, body: { config: { name: 'Old gift' } } });
const og = (await call('GET', `gifts/${id}`, { key })).data.gift.config;
ok(og.galaxy.astroCount === 0 && og.puzzle.candles === false && og.show.ending === false && og.music.hideButton === false, 'gifts saved before these features keep them switched off');
await call('PUT', `gifts/${id}`, { key, body: { config: cfg } });

ok((await call('GET', 'cron/cleanup')).status === 401, 'clean-up job refuses requests without the secret');
ok((await call('DELETE', `gifts/${id}`, { key })).status === 200, 'owner can delete the gift');
ok((await call('GET', `view/${slug}`)).status === 404, 'deleted gift is gone');

console.log(`\n${passed} passed, ${failed} failed\n`);
process.exit(failed ? 1 : 0);
