// שרת מקומי + דפדפן. משתני סביבה: APP = קובץ אפליקציה אחר, CHROME = Chrome עם H.264, FONTS = תיקייה עם heebo.css וקובצי ttf (כשאין אינטרנט)
const http = require('http'), fs = require('fs'), path = require('path');
let pw; try { pw = require('playwright'); } catch (e) { pw = require('/opt/node-tools/node_modules/playwright'); }
const { M } = require('./media'), ROOT = path.join(__dirname, '..');
const APP = process.env.APP ? path.resolve(process.env.APP) : path.join(ROOT, fs.readdirSync(ROOT).find(f => /^reels-editor-v\d+\.html$/.test(f)));
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.wasm': 'application/wasm' };
const pkg = u => path.join(__dirname, 'node_modules', u.replace(/@(\d+\.\d+\.\d+)/, ''));
async function launch() {
  const srv = http.createServer((q, s) => {
    const u = decodeURIComponent(q.url.split('?')[0]), f = u === '/app.html' ? APP : u.startsWith('/cdn/') ? pkg(u.slice(5)) : '';
    if (!f || f.includes('..') || !fs.existsSync(f)) { s.writeHead(404); return s.end(); }
    s.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' }); fs.createReadStream(f).pipe(s);
  });
  await new Promise(r => srv.listen(0, r)); const base = `http://localhost:${srv.address().port}`;
  const br = await pw.chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--autoplay-policy=no-user-gesture-required', '--no-sandbox', '--disable-background-networking', '--disable-component-update'] });
  async function context(o = {}) {
    const c = await br.newContext({ viewport: o.phone ? { width: 390, height: 844 } : { width: 1280, height: 800 }, isMobile: !!o.phone, hasTouch: !!o.phone, acceptDownloads: true });
    await c.addInitScript(b => { window.REELS_CDN = b + '/cdn'; }, base);
    await c.route('**/cdn.jsdelivr.net/npm/**', r => { const f = pkg(new URL(r.request().url()).pathname.replace('/npm/', '')); return r.fulfill({ contentType: MIME[path.extname(f)], headers: { 'access-control-allow-origin': '*' }, body: fs.readFileSync(f) }); });
    if (process.env.FONTS) {
      await c.route('**/fonts.googleapis.com/**', r => r.fulfill({ contentType: 'text/css', body: fs.readFileSync(path.join(process.env.FONTS, 'heebo.css')) }));
      await c.route('**/fonts.gstatic.com/**', r => r.fulfill({ contentType: 'font/ttf', headers: { 'access-control-allow-origin': '*' }, body: fs.readFileSync(path.join(process.env.FONTS, path.basename(r.request().url()))) }));
    }
    return c;
  }
  async function page(o = {}) {
    const p = await (o.ctx || await context(o)).newPage(); p.errs = []; p.on('pageerror', e => p.errs.push(e.message)); p.on('dialog', d => d.accept());
    await p.goto(base + '/app.html' + (o.q || '')); await p.evaluate('document.fonts.ready'); return p;
  }
  return { page, context, close: async () => { await br.close(); srv.close(); } };
}
const ready = p => p.waitForFunction('vid.readyState >= 2 && !S.audioBusy', null, { timeout: 90000 });
async function video(p, n) { const old = await p.evaluate('S.videoURL'); await p.setInputFiles('#inVideo', path.isAbsolute(n) ? n : M(n)); await p.waitForFunction(o => S.videoURL !== o, old); await ready(p); await p.waitForTimeout(120); }
async function gp(p, n) { await p.setInputFiles('#inGp', M(n)); await p.waitForFunction(x => $('fnGp').textContent === x || $('fnGp').querySelector('.err'), n); }
const start = async p => { await p.waitForTimeout(600); await p.evaluate('closeStart()'); };      // סוגר את חלון הפתיחה
module.exports = { launch, video, gp, ready, start, M };
