// שרת מקומי + דפדפן. משתני סביבה: APP = קובץ אפליקציה אחר (בתוך הריפו), CHROME = Chrome עם H.264
const http = require('http'), fs = require('fs'), path = require('path');
let pw; try { pw = require('playwright'); } catch (e) { pw = require('/opt/node-tools/node_modules/playwright'); }
const { M } = require('./media'), ROOT = path.join(__dirname, '..');
const APP = process.env.APP ? path.resolve(process.env.APP) : path.join(ROOT, fs.readdirSync(ROOT).find(f => /^reels-editor-v\d+\.html$/.test(f)));
const CHROME = process.env.CHROME || (fs.existsSync('/usr/bin/google-chrome') ? '/usr/bin/google-chrome' : undefined);
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.wasm': 'application/wasm', '.css': 'text/css', '.woff2': 'font/woff2', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png' };
function serve(q, s) {                        // הריפו כמו שהוא: הדף טוען את lib/ שלידו, בלי רשת
  const u = decodeURIComponent(q.url.split('?')[0]), f = path.join(ROOT, u);
  if (!f.startsWith(ROOT + path.sep) || !fs.existsSync(f) || !fs.statSync(f).isFile()) { s.writeHead(404); return s.end(); }
  s.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' }); fs.createReadStream(f).pipe(s);
}
async function launch() {
  const srv = http.createServer(serve);
  await new Promise(r => srv.listen(0, r)); const base = `http://localhost:${srv.address().port}`;
  const br = await pw.chromium.launch({ executablePath: CHROME, args: ['--autoplay-policy=no-user-gesture-required', '--no-sandbox', '--disable-background-networking', '--disable-component-update'] });
  const context = (o = {}) => br.newContext({ viewport: o.phone ? { width: 390, height: 844 } : { width: 1280, height: 800 }, isMobile: !!o.phone, hasTouch: !!o.phone, acceptDownloads: true, colorScheme: o.scheme || 'dark' });
  async function page(o = {}) {
    const p = await (o.ctx || await context(o)).newPage(); p.errs = []; p.on('pageerror', e => p.errs.push(e.message)); p.on('dialog', d => d.accept());
    await p.goto(base + '/' + path.relative(ROOT, APP).split(path.sep).join('/') + (o.q || '')); await p.evaluate('document.fonts.ready'); return p;
  }
  return { page, context, close: async () => { await br.close(); srv.close(); } };
}
const ready = p => p.waitForFunction('vid.readyState >= 2 && !S.audioBusy', null, { timeout: 90000 });
async function video(p, n) { const old = await p.evaluate('S.videoURL'); await p.setInputFiles('#inVideo', path.isAbsolute(n) ? n : M(n)); await p.waitForFunction(o => S.videoURL !== o, old); await ready(p); await p.waitForTimeout(120); }
async function gp(p, n) { await p.setInputFiles('#inGp', M(n)); await p.waitForFunction(x => $('fnGp').textContent === x || $('fnGp').querySelector('.err'), n); }
const start = async p => { await p.waitForTimeout(600); await p.evaluate('closeStart()'); };      // סוגר את חלון הפתיחה
module.exports = { launch, video, gp, ready, start, M, serve };
