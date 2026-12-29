// עורך הרילס של דין: service worker. בכל גרסה מעדכנים כאן את VERSION, ואת LIB_FILES אם ספרייה השתנתה.
// הדף: קודם מהרשת, ואם אין תשובה תוך 3 שניות, מהמכשיר. הספריות: קודם מהמכשיר.
// הדף נשמר רק בהתקנה, יחד עם הספריות שלו, כדי שבמכשיר תמיד תהיה גרסה שלמה אחת.
const VERSION = 'v49';
const APP = 'dean-reels-app-' + VERSION;
const LIB = 'dean-reels-lib';                 // משותף לכל הגרסאות: מספר הגרסה של כל ספרייה נמצא בנתיב שלה, ולכן אין הורדה חוזרת
const PAGE_WAIT = 3000;
const abs = f => new URL(f, self.registration.scope).href;
const PAGE = 'index.html';
const APP_FILES = [PAGE, 'manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png'];
const LIB_FILES = [
  'lib/@coderline/alphatab@1.9.0/dist/alphaTab.min.js',
  'lib/mp4-muxer@5.1.3/build/mp4-muxer.mjs',
  'lib/mp4box@0.5.3/dist/mp4box.all.min.js',
  'lib/pdfjs-dist@4.7.76/build/pdf.min.mjs',
  'lib/pdfjs-dist@4.7.76/build/pdf.worker.min.mjs',
  'lib/@ffmpeg/ffmpeg@0.12.15/dist/umd/ffmpeg.js',
  'lib/@ffmpeg/ffmpeg@0.12.15/dist/esm/worker.js',
  'lib/@ffmpeg/ffmpeg@0.12.15/dist/esm/const.js',
  'lib/@ffmpeg/ffmpeg@0.12.15/dist/esm/errors.js',
  'lib/@ffmpeg/core@0.12.10/dist/esm/ffmpeg-core.js',
  'lib/heebo@v28/heebo.css',
  'lib/heebo@v28/hebrew.woff2', 'lib/heebo@v28/latin.woff2', 'lib/heebo@v28/latin-ext.woff2', 'lib/heebo@v28/math.woff2', 'lib/heebo@v28/symbols.woff2',
];
const BIG_FILES = ['lib/@ffmpeg/core@0.12.10/dist/esm/ffmpeg-core.wasm'];      // הדף מוריד אותם ברקע אחרי הפתיחה. כישלון כאן לא מפיל את ההתקנה
const libUrls = () => [...LIB_FILES, ...BIG_FILES].map(abs);

async function get(url, opts) { const r = await fetch(url, opts); if (!r.ok) throw new Error(r.status + ' ' + url); return r; }

self.addEventListener('install', e => e.waitUntil((async () => {
  const app = await caches.open(APP), lib = await caches.open(LIB);
  await Promise.all([
    ...APP_FILES.map(async f => {
      const r = await get(abs(f), { cache: 'reload' });
      if (f === PAGE && !(await r.clone().text()).includes(`const VERSION = '${VERSION}'`)) throw new Error('index.html is not ' + VERSION);   // הדף ו-sw.js מגרסאות שונות: לא מתקינים, והדפדפן ינסה שוב בפתיחה הבאה
      await app.put(abs(f), r);
    }),
    ...LIB_FILES.map(abs).map(async u => { if (!(await lib.match(u, { ignoreVary: true }))) await lib.put(u, await get(u)); }),
  ]);
  await self.skipWaiting();
})()));

// מוחקים רק cache ישן של האפליקציה הזו: באותו דומיין יושבות עוד אפליקציות
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('dean-reels-') && k !== APP && k !== LIB) await caches.delete(k);
  const lib = await caches.open(LIB), keep = new Set(libUrls());
  for (const q of await lib.keys()) if (!keep.has(q.url)) await lib.delete(q);
  await self.clients.claim();
})()));

async function page() {
  const saved = await caches.match(abs(PAGE), { cacheName: APP, ignoreVary: true });
  if (!saved) return fetch(abs(PAGE), { cache: 'no-cache' });
  const ac = new AbortController(), timer = setTimeout(() => ac.abort(), PAGE_WAIT);      // כולל גוף התשובה: רשת שנתקעת באמצע נחשבת לא עונה
  try {
    const r = await get(abs(PAGE), { cache: 'no-cache', signal: ac.signal }), body = await r.blob();
    return new Response(body, { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
  } catch (_) { return saved; } finally { clearTimeout(timer); }
}
async function fromDevice(req, cacheName) { return (await caches.match(req.url, { cacheName, ignoreVary: true })) || fetch(req); }

// כל מה שלא מופיע כאן (תמלול, סרטונים, גרסאות ישנות ב-versions/) עובר ישר לרשת ולא נשמר
self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return;
  const bare = url.origin + url.pathname;
  if (req.mode === 'navigate') { if (bare === abs('./') || bare === abs(PAGE)) e.respondWith(page()); return; }
  if (libUrls().includes(url.href)) e.respondWith(fromDevice(req, LIB));
  else if (APP_FILES.slice(1).map(abs).includes(url.href)) e.respondWith(fromDevice(req, APP));
});

// הדף שואל מה עוד חסר
self.addEventListener('message', e => {
  if (e.data !== 'status' || !e.ports[0]) return;
  e.waitUntil((async () => {
    const has = async (u, cacheName) => !!(await caches.match(u, { cacheName, ignoreVary: true })), missing = [];
    for (const u of libUrls()) if (!(await has(u, LIB))) missing.push(u);
    const app = (await Promise.all(APP_FILES.map(f => has(abs(f), APP)))).every(Boolean);
    e.ports[0].postMessage({ version: VERSION, cache: LIB, app, missing });
  })());
});
