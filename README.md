# Giftpage

Sell personalised birthday websites. People build a gift for free, pay once to publish it, and send a link that stays locked behind a countdown until 12:00 AM on the birthday.

```
 Browser                              Netlify (or Vercel)                  Services
 ───────                              ───────────────────                  ────────
 /            landing page     ─┐
 /create      builder (autosave)│     /api/*  one function     ──────▶  Supabase  Postgres: gifts, reports
 /g/<link>    the gift          ├──▶  (server/router.js)        ──────▶  Supabase  Storage: photos
 /demo        sample gift       │                               ──────▶  Razorpay  orders, payments, webhook
 /legal/*     policy pages     ─┘     daily clean-up job        ──────▶  Resend    "your gift is live" email
```

**What's built in**

- Builder with autosave, photo uploads, a private edit link, and a "Your gifts" list per device.
- Publishing: buyers pick their link name, pay with Razorpay (UPI, cards, netbanking, wallets) and get the link by email.
- A photo puzzle: solving it turns the sky to night and reveals your message. A "Solve it for me" button appears if they get stuck.
- A background song: buyers upload an MP3 or M4A (up to 15 MB). It starts when the gift is opened, plays across every section, loops, and has a pause button.
- Astronaut couple on the Photo galaxy: two astronauts holding hands orbit the photo sphere, with faces cut from a photo you choose (drag a circle onto each face in the builder).
- Candles after the puzzle: a cake rises, they blow into the microphone (or tap) to put the candles out, confetti bursts, and a surprise photo with a caption is revealed.
- Visit log: each time a published link is opened (and when the gift itself is opened) the time, device type/model, system, browser and an approximate location (city/region/country from the IP address — never a street address or GPS, and the IP itself isn't stored) are recorded. The creator sees it in the builder's **Visits** tab and can download a CSV. Needs `supabase/visits.sql` run once. Approximate location uses the geo data the host (Netlify/Vercel) attaches to each request, so there's no extra service; it's disclosed on the privacy page.
- A **Gifts** section: a little form at the end where the birthday person ticks what they'd like (up to 8 options you write) and adds a note, then sends it back. Replies appear in the builder's **Replies** tab (with a "most wanted" tally and a CSV download) — nothing is emailed. Needs `supabase/responses.sql` run once.
- An **opening glimpse**: a cinematic slideshow that plays first — photos and short videos, one at a time, with a slow fade and gentle zoom. In the **Glimpse** tab you pick which photos and videos appear (with **Select all** / **Photos only**), set their **order** with ↑ ↓, choose the **animation speed** (slow/medium/fast), and upload videos (MP4/WebM/MOV, up to 60 MB each; glimpse only). Videos need `supabase/video.sql` run once (raises the bucket to 60 MB and allows video types).
- A **closing glimpse** after the chat: the same slideshow comes back, starting with the next photo or video after where the opening one stopped. It has its own caption and on/off switch in the **Closing glimpse** tab.
- **Hide the song button**: a tick box under the song in Basics removes the ♪ pause button from the gift.
- **Page pacing**: each page holds for 5 seconds before the next one appears, so the gift is read at a gentle pace. The puzzle (solve) and Gifts (send) pages keep their own locks instead.
- **Choose which photo goes where**: on the Polaroid wall and the Galaxy cards, tap a slot's thumbnail to pick any uploaded photo for it (or leave it on "Auto" to use the next photo in order). The puzzle photo can also be picked from your uploads ("Choose from your photos"), and the sketchbook has its own per-page photo controls.
- **Galaxy face shape**: the astronaut face cut-outs can be a **circle** or an **oval** (ovals fit faces better) — set it in the Galaxy tab.
- **Reposition a photo**: photos are cropped to fill each frame, so tap the ⤢ on any photo thumbnail — in Basics, Glimpse, the Polaroid/Galaxy slots, or the sketchbook — to drag its focal point (what stays in view). The setting is saved per photo and applied on every page the photo appears.
- Up to **100 photos and videos** per gift in total (whichever mix), bounded by the storage limit.
- **Delete a gift** from the builder: the Basics tab's "Delete this gift", or the × on any gift in the **Your gifts** list. It removes the gift, its link, and every photo and video for good.
- **Skip the waiting**: set `SKIP_PASSWORD` to show a button on the countdown that opens a gift early for anyone who knows the password (one password for every gift).
- A real lock. Before the opening time the server sends only the countdown. Photos and messages are released after midnight in the chosen time zone, so changing a phone's clock does nothing.
- Edits after publishing go live immediately. Buyers can delete a gift and all its photos.
- A Razorpay webhook publishes gifts even if the buyer closes the tab mid-payment.
- A report button on every gift, plus an admin command to take pages down.
- Automatic clean-up: unpaid drafts after 30 days, published gifts are kept until deleted (set `KEEP_DAYS` to expire them).
- Landing page, demo, and the Terms, Privacy, Refunds, Delivery and Contact pages Razorpay asks for.

---

## 1. Run it on your laptop (5 minutes, no accounts)

You need Node.js 22 or newer (20 still works, but Supabase is dropping support for it).

```bash
npm install
cp .env.example .env      # local settings: file storage + fake checkout
npm run dev               # http://localhost:3000
```

Make a gift at `/create` and publish it. The checkout is a **test screen**, so no money moves. Data goes in `./.data`.

Run the automated end-to-end check in a second terminal while `npm run dev` is running:

```bash
npm test                  # 24 checks: drafts, uploads, link names, payment, lock, reports, deletion
```

## 2. Make it yours

| What | Where |
|---|---|
| Brand name | `BRAND_NAME` env var **and** `brand` in `public/assets/site.js` |
| Price | `PRICE_INR` env var (landing page and builder read it automatically) |
| Your legal name, address, email, phone | `public/assets/site.js` (fills every legal page) |
| Link preview image for WhatsApp | Replace `https://YOUR-DOMAIN` in `public/index.html` and `public/view.html`; swap `public/og.png` if you like |
| Policy wording | `public/legal/*.html`. These are **templates**: have a lawyer or CA review them. |
| How long things are kept | `KEEP_DAYS` (0 = forever), `DRAFT_DAYS` env vars (update the privacy page to match) |

## 3. Go live

Do these in order. Start Razorpay in **test mode**. Switch to live keys only after a full test purchase on your real domain.

### a. Supabase (database + photo storage)
1. Create a project at supabase.com. Choose the **Mumbai** region if most buyers are in India.
2. Open **SQL Editor**, paste in `supabase/schema.sql`, and click **Run**. This creates the tables, locks them down, and creates the `gift-photos` bucket.
3. In **Project Settings → API**, copy the **Project URL** and the **service_role** key. The service_role key is a secret: never put it in front-end code.

### b. Razorpay (payments)
1. Sign up at razorpay.com and complete KYC: PAN, bank account and business details. Sole proprietorship is the simplest route. They review your website, so deploy first (step d) with the legal pages filled in.
2. In **Account & Settings → API Keys**, generate **test** keys.
3. In **Account & Settings → Webhooks**, add `https://YOUR-DOMAIN/api/webhooks/razorpay` with the events **payment.captured** and **order.paid**. Set a secret.

### c. Resend (email, recommended)
Buyers need the email: it carries their private edit link.
1. Sign up at resend.com and add your domain. Add the DNS records it shows you.
2. Create an API key. Set `EMAIL_FROM`, for example `Giftpage <hello@yourdomain.in>`.

### d. Netlify (hosting)
Everything Netlify needs is already in the project: `netlify.toml` (publish folder, page routes, headers), `netlify/functions/api.mjs` (all `/api/*` routes) and `netlify/functions/cleanup.mjs` (daily clean-up).

1. **Put the code on GitHub.** Create a **private** repo and push this folder to it:
   ```bash
   git init && git add . && git commit -m "Giftpage"
   git branch -M main
   git remote add origin https://github.com/<you>/giftpage.git
   git push -u origin main
   ```
   `.env` and `.data` are in `.gitignore`, so your local secrets and test data stay off GitHub.
2. **Create the site.** In Netlify, go to **Add new project → Import an existing project → GitHub** and pick the repo. Netlify reads `netlify.toml`, so leave **Build command** empty, check **Publish directory** shows `public`, and click **Deploy**. The first deploy will show "Storage is not set up" errors until the next step is done. That's expected.
3. **Add environment variables.** Go to **Project configuration → Environment variables → Add a variable** (or "Import from a .env file"). Make sure each one's **scopes include Functions**; "All scopes" is fine.

   ```
   SITE_URL=https://yourdomain.in
   BRAND_NAME=Giftpage
   PRICE_INR=299
   SUPABASE_URL=...            SUPABASE_SERVICE_ROLE_KEY=...      SUPABASE_BUCKET=gift-photos
   RAZORPAY_KEY_ID=...         RAZORPAY_KEY_SECRET=...            RAZORPAY_WEBHOOK_SECRET=...
   RESEND_API_KEY=...          EMAIL_FROM=Giftpage <hello@yourdomain.in>
   ADMIN_TOKEN=<random>
   ```

   Generate random values with `node -e "console.log(require('crypto').randomBytes(24).toString('hex'))"`.
   **Do not** set `TEST_PAYMENTS` or `GIFTPAGE_LOCAL` on Netlify.
4. **Redeploy** so the functions pick up the variables: **Deploys → Trigger deploy → Deploy project without cache**. Then open `https://<your-project>.netlify.app/api/health`. It should show `"store":"supabase"` and `"payments":"razorpay"`.
5. **Connect your domain.** Go to **Domain management → Add a domain** and follow the DNS records Netlify shows: either point your registrar's nameservers to Netlify DNS, or add the records it lists. HTTPS is set up automatically once DNS resolves.
6. **Update the URL everywhere.** If `SITE_URL` was a temporary `.netlify.app` address, change it to your domain and redeploy. Point the Razorpay webhook at `https://yourdomain.in/api/webhooks/razorpay`.
7. **Clean-up job.** This needs nothing from you. It runs daily at 09:00 IST on your published production deploy. Find it under **Logs → Functions → cleanup**.

From now on, every `git push` to `main` deploys automatically.

<details><summary>Prefer Vercel instead?</summary>

The project also works on Vercel unchanged (`vercel.json` and `api/index.js`): import the repo with Framework preset **Other**, add the same environment variables plus `CRON_SECRET=<random>`, and deploy. Vercel's free Hobby plan is for non-commercial use, so you'd need Pro once you take payments.
</details>

### e. Test the live site, then flip to real money
1. Run `SITE_URL=https://yourdomain.in npm test`. It runs everything except the payment steps against your real setup.
2. Make one real purchase in Razorpay test mode. For UPI, use `success@razorpay`; Razorpay's docs list test cards. Check that the gift publishes, the email arrives, and the countdown shows.
3. Swap in your **live** Razorpay keys, add the same webhook in live mode, and redeploy.

## Private mode (only gift links are public)

Set **`PRIVATE_SITE=true`** and **`BUILDER_PASSWORD=<something long>`** in Netlify, then redeploy.
- **Home page and `/demo`** show a plain "Private" page with no links (done at build time by `scripts/build.mjs`, which writes `public/_redirects`).
- **`/create`** asks for the password. The server refuses to create, edit or publish gifts without it, so the builder can't be used by calling the API directly either. Each device asks once; changing the password logs every device out.
- **Gift pages** drop the "Made with" and "Report" links, and the "wrong link" page has no buttons.
- `/api/health` shows `"site": "private (builder needs the password)"`.

Run the tests against a private site with `BUILDER_PASSWORD=... npm test`. To go public again (for example when you start selling), delete `PRIVATE_SITE` and redeploy.

## Background songs: one-time Supabase step

Songs are stored in the same `gift-photos` bucket. If you set up Supabase **before** songs were added, run `supabase/music.sql` once (SQL Editor → New query → paste → Run). It lets the bucket accept audio files up to 15 MB. `/api/health` shows `"music":"ok"` when it's done.

Glimpse **videos** are stored in the same bucket. If you set up Supabase before videos were added, run `supabase/video.sql` once — it raises the bucket's per-file limit to 60 MB and allows `video/mp4`, `video/webm` and `video/quicktime`. Without it, Supabase refuses video uploads (the builder then points you to this file).

Songs upload from the buyer's browser straight to Supabase through a one-time link, so large files don't pass through Netlify.

Picking a song in the builder only loads it in the browser as a **demo**: you can play it, set its volume and hear it in the preview. It's uploaded only when you press **Save song**, so trying songs doesn't use up storage. The volume slider is only in the builder; it sets the volume the song plays at in the gift.

**Storage limit.** Before every upload (photos and songs), the server checks how much the bucket already holds and refuses the upload if it would go past `STORAGE_LIMIT_MB` (default 1000, matching Supabase's 1 GB free plan). `/api/health` shows current use, for example `"storage": "84 MB of 1000 MB used (8%)"`. The check needs the `gift_storage_used` function from `supabase/music.sql`; without it, uploads still work but aren't checked. If you upgrade Supabase, raise `STORAGE_LIMIT_MB` in Netlify (and add it to `SECRETS_SCAN_OMIT_KEYS`).

## Payments are switched off (free for now)

Every gift publishes for free. Razorpay is never contacted, and its environment variables are ignored.
- The builder's button says **Publish**, email is optional, and gifts go live instantly.
- The landing page and terms say publishing is free.

To start charging with Razorpay later:
1. In `server/payments.js`, change `PAYMENTS_ENABLED = false` to `true`.
2. Uncomment every block marked `RAZORPAY`, in `server/payments.js`, `server/router.js` (the webhook) and `public/assets/builder.js` (the checkout window). Each starts with `/* RAZORPAY` and ends with `RAZORPAY */`.
3. Add your Razorpay keys and webhook (step 3b above), then redeploy.

Gifts published while it was free stay live. (`FREE_PUBLISHING=true` also forces free mode once payments are back on, if you ever want to pause charging without touching code.)

## 4. Running the business

- **Reports and takedowns**
  ```bash
  SITE_URL=https://yourdomain.in ADMIN_TOKEN=... npm run admin -- reports
  SITE_URL=https://yourdomain.in ADMIN_TOKEN=... npm run admin -- disable some-link "reason"
  SITE_URL=https://yourdomain.in ADMIN_TOKEN=... npm run admin -- enable some-link
  ```
- **Refunds:** issue them from the Razorpay dashboard. To also take the page down, use `disable`.
- **Finding a buyer's gift:** in Supabase, open the **Table Editor** for `gifts` and search by email or slug.
- **Setup check:** open `https://yourdomain.in/api/health`. It tests the database and photo bucket and says in plain words what's wrong, for example a missing table or the wrong Supabase key.
- **Logs:** Netlify → your project → **Logs → Functions → api**. Failed emails and payment errors are logged there.
- **Costs to start:** the free tiers of Supabase and Resend, plus Razorpay's per-transaction fee, cover early sales.
  - Netlify's free plan has monthly usage limits, and function calls count towards them. Check the usage page as sales grow, and upgrade before you hit the limit.
  - Supabase can pause idle free projects. Move to its paid plan once you're selling.
  - Check each provider's current terms and pricing.

## Security notes

- **SQL injection:** there is no hand-written SQL in the app. Every database call goes through Supabase's query builder, which sends values as data, never as SQL. Gift ids must be UUIDs and link names must be `a-z 0-9 -` before anything is sent to the database, at both the API and the storage layer. `npm test` sends injection payloads (`' OR '1'='1`, `DROP TABLE`, filter tricks, path traversal, broken `%` encoding) and checks they're refused cleanly.
- **Database access:** row level security is on with no policies, so the public key can't read anything; only the server, with the secret key, can. The `gift_storage_used` function takes only the bucket name and can be called only by the server.
- **Scripts in content:** names and messages are shown as text, never as HTML, and photo and song addresses must point at your own storage.

## 5. Good to know

- **The edit link is the password.** Anyone with it can edit or delete that gift. It's shown after creating, kept on the device, and emailed after payment.
- **"Their own time zone"** opens at midnight on the viewer's device. The server can't know where the viewer is, so it releases content once that date has begun anywhere on Earth (UTC+14). Someone technical could get in up to a day early. The fixed zones (IST, UK, US, and so on) are exact.
- **Photos** are in a public bucket under random file names. Their URLs are never sent to anyone before the gift opens.
- **No rate limiting yet.** If you get abuse, add rate-limit rules for `/api/gifts` and `/api/report` in your host's firewall or security settings.
- The renderer (`public/gift/gift.js`) is shared by the builder preview, the live gift and the demo, so what buyers preview is exactly what recipients see.

## Project layout

```
netlify.toml              Netlify: publish folder, page routes, headers
netlify/functions/         api.mjs (every /api/* route), cleanup.mjs (daily job)
api/index.js, vercel.json Vercel equivalents (unused on Netlify)
server/router.js          all endpoints
server/store/             local.js (dev files) and supabase.js (production)
server/payments.js        Razorpay orders + signature checks (test mode for local)
server/email.js           Resend
server/sanitize.js        whitelists gift data and photo URLs
server/time.js            midnight-in-a-time-zone, server side
public/index.html         landing page          public/create.html   builder
public/view.html          the gift at /g/<link> public/demo.html     sample gift
public/gift/              renderer (gift.js, gift.css)
public/assets/            builder.js, defaults.js, site.js (your details), styles
public/legal/             policy pages
supabase/schema.sql       database + bucket setup
scripts/smoke-test.js     end-to-end API check   scripts/admin.js   moderation CLI
dev-server.js             local server with the same routes as Vercel
```
