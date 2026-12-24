// ייצוא מלא מול תצוגה מקדימה: 1080x1920, אותם פריימים, והסאונד על ההבזק. הרצה: node export.js [מסנן]. CHROME חייב לתמוך ב-H.264
const { media, M, ff } = require('./media'), L = require('./lib'), fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const OUT = path.join(__dirname, 'media', 'out');
const num = (v, d) => +v.toFixed(d);
function onsets(f) { const b = Buffer.from(execFileSync('ffmpeg', ['-v', 'error', '-i', f, '-vn', '-af', 'aresample=async=1:first_pts=0', '-ac', '1', '-ar', '48000', '-f', 's16le', '-'], { maxBuffer: 1 << 30 })), d = new Int16Array(b.buffer, b.byteOffset, b.length >> 1), o = []; let mx = 0, last = -1e9; for (const v of d) mx = Math.max(mx, Math.abs(v)); d.forEach((v, i) => { if (Math.abs(v) > mx * 0.1) { if (i - last > 4800) o.push(num(i / 48000, 3)); last = i; } }); return o; }
function flashes(f, fps) { const b = ff('-i', f, '-an', '-vf', 'crop=40:40:40:60,scale=1:1', '-pix_fmt', 'gray', '-f', 'rawvideo', '-'), o = []; for (let i = 0; i < b.length; i++) if (b[i] > 225 && !(b[i - 1] > 225)) o.push(num(i / fps, 3)); return o; }
const rgb = (f, vf) => ff('-i', f, '-vf', (vf ? vf + ',' : '') + 'scale=270:480', '-frames:v', '1', '-pix_fmt', 'rgb24', '-f', 'rawvideo', '-');
async function run(p) {                      // לוחץ ייצוא ומחזיר את הקובץ
  await p.evaluate('$("mDownload").hidden = true'); await p.click('#exportBtn'); await p.waitForFunction('(!$("mDownload").hidden || $("mTitle").textContent === STR.failed) && !S.exporting', null, { timeout: 90000 });
  const b = await p.evaluate(async () => { const u = new Uint8Array(await shareFile.arrayBuffer()); let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode.apply(null, u.subarray(i, i + 32768)); return btoa(s); });
  await p.evaluate('modal(false)'); return Buffer.from(b, 'base64');
}
const speech = () => { S.chords = [{ t0: 1, t1: 2, name: 'Am' }, { t0: 2, t1: 4, name: 'G' }]; S.shapes = { Am: { f: [-1, 0, 2, 2, 1, 0], fing: [0, 0, 2, 3, 1, 0], base: 1 } }; S.caps = [1, 2.2].map((t, i) => { const c = { id: i + 1, t0: t, t1: t + 1, words: [] }; setCapText(c, i ? 'אקורד Am G עכשיו' : 'שלום לכולם היום'); return c; }); renderChords(); renderCaps(); };
// [שם, סרטון, טאב, שאילתה, fps, חיתוך, הכנה, הפרש מותר בין סאונד לתמונה]
const V = '?codec=vp9', CASES = [
  ['טאב, לאורך, 60', 'port.mp4', 'solo.gp', V, 60, null], ['טאב, H.264 בלי סאונד', 'silent.mp4', 'solo.gp', '', 60, [0.7, 4.2]], ['טאב, לרוחב, חתוך', 'land.mp4', 'two.gp', V, 30, [0.5, 4]],
  ['טאב, מסובב כמו אייפון', 'rot.mov', 'solo.gp', V, 30, null], ['טאב, סאונד שמתחיל מאוחר', 'late.mp4', 'solo.gp', V, 30, null, null, 0.4], ['טאב, מסך מפוצל, בהיר', 'port.mp4', 'solo.gp', V, 30, [0.733, 4.31], () => { S.theme = 'light'; applyTheme(); setCfgOverride({ style: 'split' }); }],
  ['דיבור, כתוביות ואקורדים', 'port.mp4', null, V, 30, [0.5, 4], speech], ['דיבור, לרוחב, עוצמה 6+', 'land.mp4', null, V, 30, null, () => { S.gainDb = 6; syncEdit(); }], ['הקלטה בזמן אמת והמרה', 'port.mp4', 'solo.gp', '?realtime=1&forceWebm=1', 30, [0.6, 3.6], null, 0, true]];
(async () => {
  await media(); fs.mkdirSync(OUT, { recursive: true }); const b = await L.launch(), list = CASES.filter(c => c[0].includes(process.argv[2] || '')); let i = 0, bad = 0;
  await Promise.all([0, 1, 2].map(async () => { while (i < list.length) {
    const k = i++, [name, v, g, q, fps, tr, prep, lag = 0, rt] = list[k], p = await b.page({ q }), f = path.join(OUT, k + '.mp4'), no = [];
    try {
      if (!g) await p.evaluate('setMode("speech")'); await L.video(p, v); if (g) await L.gp(p, g); await L.start(p);
      await p.evaluate(([fps, tr]) => { S.fps = fps; if (tr) { [S.tIn, S.tOut] = tr; syncEdit(); } if (!S.audio) setOffset(1); }, [fps, tr]); if (prep) await p.evaluate(prep);
      fs.writeFileSync(f, await run(p)); const st = JSON.parse(execFileSync('ffprobe', ['-v', 'error', '-count_frames', '-show_streams', '-of', 'json', f])).streams, vs = st.find(s => s.codec_type === 'video'), as = st.find(s => s.codec_type === 'audio');
      const dur = await p.evaluate('tOut() - tIn()'); if (vs.width !== 1080 || vs.height !== 1920) no.push(`מידות ${vs.width}x${vs.height}`); if (!rt && +vs.nb_read_frames !== Math.round(dur * fps)) no.push(`פריימים ${vs.nb_read_frames}`); if (!as !== (v === 'silent.mp4')) no.push('סאונד');
      const F = flashes(f, fps), O = as ? onsets(f) : [], t0 = tr ? tr[0] : 0; let sync = 0;
      if (!F.length) no.push('אין הבזקים'); if (as) { if (!O.length) no.push('אין צלילים'); if (rt) { const d = F.map(x => Math.min(...O.map(o => Math.abs(o - x)))).sort((x, y) => x - y); sync = d[d.length >> 1]; const n = O.filter(o => Math.abs(((o + t0) % 0.5 + 0.25) % 0.5 - 0.25) > 0.07).length; if (n) no.push(`${n} צלילים לא במקום`); }      // הקלטה בזמן אמת: מחשב איטי מפספס הבזקים קצרים, ולכן חציון, והצלילים מול המקום שלהם במקור
        else O.forEach(o => { const d = Math.min(...F.map(x => Math.abs(o - lag - x))); sync = Math.max(sync, d); }); if (sync > (rt ? 0.07 : 0.045)) no.push(`סאונד זז ${sync.toFixed(3)}`); }
      let worst = 0; if (!rt) for (const t of [0.1, 0.45, 1.25, 1.8, 2.4, 2.9]) {
        const n = Math.round(t * fps), a = rgb(f, `select=eq(n\\,${n})`), png = f.replace('.mp4', '.png');
        fs.writeFileSync(png, Buffer.from(await p.evaluate(async t => { await seekTo(t); await new Promise(r => setTimeout(r, 150)); S.still = true; render(); const s = cv.toDataURL(); S.still = false; return s.split(',')[1]; }, t0 + n / fps + 0.0035), 'base64'));
        const w = rgb(png); let m = 0; for (let j = 0; j < w.length; j++) if (Math.abs(a[j] - w[j]) > 60) m++; m = m / w.length * 100; worst = Math.max(worst, m); if (m > 2.5) no.push(`פריים ${t} שונה ב-${m.toFixed(1)}%`);
      }
      if (p.errs.length) no.push(p.errs[0]); console.log(no.length ? '✗' : '✓', name, `· ${vs.codec_name} ${vs.nb_read_frames} פריימים · סאונד מול תמונה ${(sync * 1000).toFixed(0)}ms · הפרש מרבי ${worst.toFixed(2)}%`, no.join(', '));
    } catch (e) { no.push(e.message); console.log('✗', name, e.message.split('\n')[0]); }
    if (no.length) bad++; await p.context().close();
  } })); await b.close(); process.exit(bad ? 1 : 0);
})();
