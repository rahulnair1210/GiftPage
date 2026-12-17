// Turns a browser's User-Agent (plus optional Client Hints) into a short, readable device description.
// Browsers never reveal the name someone gave their phone; this is the device type/model, system and browser.
const clean = (s, max = 60) => String(s || '').replace(/[^\w .,()+\-/]/g, '').trim().slice(0, max);

export function describeDevice(ua = '', hints = {}, headers = null) {
  ua = String(ua).slice(0, 500);
  const h = (k) => (headers ? String(headers.get(k) || '').replace(/"/g, '') : '');
  const model = clean(hints.model || h('sec-ch-ua-model'), 40);
  const hintPlatform = clean(hints.platform || h('sec-ch-ua-platform'), 20);
  const hintVersion = clean(hints.platformVersion || h('sec-ch-ua-platform-version'), 20);

  // --- device type and system ---
  let device = 'Unknown device', os = '';
  let m;
  if (/iPad/.test(ua) || (/Macintosh/.test(ua) && /Mobile\//.test(ua))) { device = 'iPad'; m = ua.match(/OS (\d+)[._](\d+)/); os = m ? `iPadOS ${m[1]}.${m[2]}` : 'iPadOS'; }
  else if (/iPhone/.test(ua)) { device = 'iPhone'; m = ua.match(/iPhone OS (\d+)[._](\d+)/); os = m ? `iOS ${m[1]}.${m[2]}` : 'iOS'; }
  else if (/Android/.test(ua)) {
    const tablet = !/Mobile/.test(ua);
    m = ua.match(/Android ([\d.]+);\s*([^;)]+?)(?:\s+Build|\)|;)/);
    const uaModel = m && m[2] && !/^K$/.test(m[2]) ? clean(m[2], 40) : '';
    const mdl = model || uaModel;
    device = `Android ${tablet ? 'tablet' : 'phone'}${mdl ? ` (${mdl})` : ''}`;
    const reduced = /Android 10; K\)/.test(ua);   // newer Chrome hides the real version and model unless the phone shares them
    const ver = hintPlatform === 'Android' && hintVersion ? hintVersion.split('.')[0] : (!reduced && m ? m[1].split('.')[0] : '');
    os = ver ? `Android ${ver}` : 'Android';
  }
  else if (/Windows NT/.test(ua)) { device = 'Windows PC'; const v = hintPlatform === 'Windows' && parseInt(hintVersion, 10); os = v >= 13 ? 'Windows 11' : 'Windows'; }
  else if (/CrOS/.test(ua)) { device = 'Chromebook'; os = 'ChromeOS'; }
  else if (/Macintosh|Mac OS X/.test(ua)) { device = 'Mac'; os = 'macOS'; }
  else if (/Linux/.test(ua)) { device = 'Linux computer'; os = 'Linux'; }

  // --- browser, including in-app browsers people open links in ---
  let browser = 'Browser';
  if (/WhatsApp/i.test(ua)) browser = 'WhatsApp in-app browser';
  else if (/Instagram/.test(ua)) browser = 'Instagram in-app browser';
  else if (/FBAN|FBAV|FB_IAB/.test(ua)) browser = 'Facebook in-app browser';
  else if (/Snapchat/.test(ua)) browser = 'Snapchat in-app browser';
  else if (/Line\//.test(ua)) browser = 'LINE in-app browser';
  else if (/SamsungBrowser/.test(ua)) browser = 'Samsung Internet';
  else if (/EdgA?\/|Edg\//.test(ua)) browser = 'Edge';
  else if (/OPR\/|Opera/.test(ua)) browser = 'Opera';
  else if (/Firefox|FxiOS/.test(ua)) browser = 'Firefox';
  else if (/CriOS/.test(ua)) browser = 'Chrome';
  else if (/Chrome\//.test(ua)) browser = 'Chrome';
  else if (/Safari\//.test(ua)) browser = 'Safari';

  const bot = /bot\b|crawl|spider|slurp|facebookexternalhit|HeadlessChrome|Lighthouse|Prerender/i.test(ua);   // link previews and crawlers aren't people
  return { device: clean(device, 80), os: clean(os, 30), browser: clean(browser, 40), bot };
}

const COUNTRY_NAMES = { IN: 'India', US: 'United States', GB: 'United Kingdom', AE: 'UAE', CA: 'Canada', AU: 'Australia', SG: 'Singapore', PK: 'Pakistan', BD: 'Bangladesh', NP: 'Nepal', LK: 'Sri Lanka', SA: 'Saudi Arabia', QA: 'Qatar', KW: 'Kuwait', OM: 'Oman', DE: 'Germany', FR: 'France', NL: 'Netherlands', IE: 'Ireland', NZ: 'New Zealand', MY: 'Malaysia', ZA: 'South Africa' };
const cl = (s, max = 60) => String(s || '').replace(/[^\w .,'()\-]/g, '').trim().slice(0, max);

/** Approximate location from the hosting platform's geo (IP-based, city-level at best). No street address, no GPS.
 *  Accepts a geo object (Netlify context.geo) and/or the request headers (Vercel x-vercel-ip-*, Netlify x-nf-geo). */
export function describeLocation(geo, headers) {
  const h = (k) => (headers ? String(headers.get(k) || '') : '');
  let city = '', region = '', cc = '';
  if (geo && typeof geo === 'object') {
    city = geo.city || '';
    region = (geo.subdivision && (geo.subdivision.name || geo.subdivision.code)) || geo.region || '';
    cc = (geo.country && (geo.country.code || geo.country.name)) || geo.country_code || geo.country || '';
  }
  if (!cc && h('x-nf-geo')) { try { const g = JSON.parse(Buffer.from(h('x-nf-geo'), 'base64').toString('utf8')); city = city || g.city || ''; region = region || (g.subdivision && (g.subdivision.name || g.subdivision.code)) || ''; cc = cc || (g.country && (g.country.code || g.country.name)) || ''; } catch {} }
  if (!cc) { city = city || decodeURIComponent(h('x-vercel-ip-city') || ''); region = region || h('x-vercel-ip-country-region'); cc = cc || h('x-vercel-ip-country'); }
  if (!cc) cc = h('cf-ipcountry') || h('x-country');
  city = cl(city, 60); region = cl(region, 60); cc = cl(cc, 40).toUpperCase().slice(0, 2);
  const country = COUNTRY_NAMES[cc] || cc;
  const location = [city, region && region !== city ? region : '', country].filter(Boolean).join(', ');
  return { location, country };
}
