// בדיקה לכל באג שתוקן. הרצה: node regress.js [חלק משם הבדיקה]. מול גרסה ישנה: APP=../versions/reels-editor-v40.html node regress.js
const { media } = require('./media'), L = require('./lib'), { M } = L;
const T = [], test = (name, fn, o) => T.push({ name, fn, o }), eq = (a, b, m = '') => { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(`${m} קיבלתי ${JSON.stringify(a)} במקום ${JSON.stringify(b)}`); };
const near = (a, b, d, m = '') => { if (!(Math.abs(a - b) <= d)) throw new Error(`${m} קיבלתי ${a} במקום ${b}`); };
const hash = p => p.evaluate(() => { const d = ctx.getImageData(0, 0, W, H).data; let h = 0; for (let i = 0; i < d.length; i += 4) h = (h * 31 + d[i] + d[i + 1] * 3 + d[i + 2] * 7) | 0; return h; });
const dropOn = (p, sel, name) => p.evaluate(async ([sel, b64, name]) => { const f = new File([Uint8Array.from(atob(b64), c => c.charCodeAt(0))], name, { type: 'video/mp4' }), dt = new DataTransfer(); dt.items.add(f); (sel ? document.querySelector(sel) : document.body).dispatchEvent(new DragEvent('drop', { dataTransfer: dt, bubbles: true, cancelable: true })); }, [sel, require('fs').readFileSync(M(name)).toString('base64'), name]);

test('החלפה לסרטון בלי סאונד: הסנכרון של הקודם לא נשאר', async p => { await L.video(p, 'port.mp4'); near(await p.evaluate('S.offset'), 1, 0.02); await L.video(p, 'silent.mp4'); eq(await p.evaluate('S.offset'), 0); });
test('החלפת סרטון: העוצמה נמדדת על הסאונד החדש', async p => {
  await L.video(p, 'port.mp4'); await L.video(p, 'quiet.mp4'); const [pk, real, l] = await p.evaluate(() => { let m = 0; for (const v of S.audio.getChannelData(0)) m = Math.max(m, Math.abs(v)); return [trimPeak(), m, measureLUFS(S.audio, tIn(), tOut())]; });
  near(pk, real, 0.001, 'שיא:'); const l2 = await p.evaluate('(lufsCache = null, measureLUFS(S.audio, tIn(), tOut()))'); near(l, l2, 0.01, 'LUFS:');
});
test('החלפת סרטון: האקורדים, הפריטה והניתוח של הקודם נמחקים', async p => {
  await p.evaluate('setMode("speech")'); await L.video(p, 'port.mp4'); await p.evaluate('runAnalyze()'); await p.evaluate(() => { S.chords = [{ t0: 1, t1: 2, name: 'Am' }]; renderChords(); });
  if (!await p.evaluate('!!AN && !!S.strum')) throw new Error('הניתוח לא רץ'); await L.video(p, 'land.mp4'); eq(await p.evaluate('[!!AN, S.chords.length, !!S.strum, $("chordList").children.length]'), [false, 0, false, 0]);
});
test('החלפת סרטון באמצע ניתוח: התוצאות של הקודם לא נכנסות', async p => {
  await p.evaluate('setMode("speech")'); await L.video(p, 'port.mp4'); await p.evaluate('window.job = runAnalyze(), 0'); await L.video(p, 'silent.mp4'); await p.evaluate('job'); eq(await p.evaluate('[!!AN, S.chords.length, $("gfxAnalyze").disabled]'), [false, 0, false]);
});
test('החלפת סרטון באמצע תמלול: הכתוביות של הקודם לא נכנסות', async p => {
  await p.evaluate('setMode("speech")'); await L.video(p, 'port.mp4');
  await p.evaluate(() => { window.fetch = () => new Promise(r => { window.answer = () => r(new Response(JSON.stringify({ words: [{ w: 'שלום', s: 0, e: 1 }] }))); }); $('capUrl').value = 'https://x.invalid'; $('capTranscribe').click(); });
  await p.waitForFunction('!!window.answer'); await L.video(p, 'land.mp4'); await p.evaluate('answer()'); await p.waitForFunction('!$("capTranscribe").disabled'); eq(await p.evaluate('S.caps.length'), 0);
});
test('סרטון פגום אחרי סרטון תקין: אין ייצוא ואין שאריות', async p => {
  await L.video(p, 'port.mp4'); await p.setInputFiles('#inVideo', M('bad.mp4')); await p.waitForSelector('#fnVideo .err'); await p.waitForTimeout(200);
  eq(await p.evaluate('[$("exportBtn").disabled, S.audio, $("startGo").disabled]'), [true, null, true]);
});
test('סרטון פגום באמצע קריאת הקול: לא נתקע על "קורא את הקול"', async p => {
  await p.evaluate(() => { const d = OfflineAudioContext.prototype.decodeAudioData; OfflineAudioContext.prototype.decodeAudioData = async function (b) { await new Promise(r => setTimeout(r, 1200)); return d.call(this, b); }; });
  await p.setInputFiles('#inVideo', M('port.mp4')); await p.waitForFunction('S.audioBusy'); await p.setInputFiles('#inVideo', M('bad.mp4')); await p.waitForTimeout(1800); eq(await p.evaluate('!!S.audioBusy'), false);
  await L.video(p, 'land.mp4'); eq(await p.evaluate('$("exportBtn").disabled'), false);
});
test('לחיצה כפולה על ייצוא מפעילה ייצוא אחד', async p => {
  await L.video(p, 'silent.mp4'); await L.start(p);
  await p.evaluate(() => { S.fps = 30; S.tOut = 1; window.n = 0; const V = VideoEncoder; window.VideoEncoder = class extends V { constructor(o) { super(o); window.n++; } }; $('exportBtn').click(); $('exportBtn').click(); });
  await p.waitForFunction('!$("mDownload").hidden && !S.exporting', null, { timeout: 60000 }); await p.waitForTimeout(500); eq(await p.evaluate('n'), 1, 'מספר הייצואים:');
});
test('קובץ שנגרר באמצע ייצוא לא מחליף את הסרטון', async p => {
  await L.video(p, 'silent.mp4'); await L.start(p); await p.evaluate('S.fps = 30'); await p.click('#exportBtn'); await p.waitForFunction('S.exporting && S.forceT > 0.2');
  await dropOn(p, null, 'land.mp4'); await p.waitForFunction('!S.exporting', null, { timeout: 60000 }); eq(await p.evaluate('S.videoName'), 'silent');
});
test('ביטול בזמן ההמרה ל-MP4 עוצר את הייצוא', async p => {
  await L.video(p, 'silent.mp4'); await L.start(p); await p.evaluate('S.fps = 30, S.tOut = 1.5'); await p.click('#exportBtn'); await p.waitForFunction('$("mTitle").textContent === STR.converting', null, { timeout: 30000 });
  await p.click('#mCancel'); await p.waitForFunction('!S.exporting', null, { timeout: 60000 }); eq(await p.evaluate('[$("mDownload").hidden, $("modal").classList.contains("show")]'), [true, false]);
  await p.click('#exportBtn'); await p.waitForFunction('!$("mDownload").hidden', null, { timeout: 60000 });                                       // ואפשר לייצא שוב
}, { q: '?realtime=1&forceWebm=1' });
test('כפתורים כבויים נשארים כבויים אחרי רענון וייצוא', async p => {
  const st = () => p.evaluate('[$("reqClear").disabled, $("capClear").disabled, document.querySelector("[data-list=capList] .lp").disabled]'); eq(await st(), [true, true, true], 'בפתיחה:');
  await L.video(p, 'silent.mp4'); await L.start(p); await p.evaluate('S.fps = 30, S.tOut = 1'); await p.click('#exportBtn'); await p.waitForFunction('!$("mDownload").hidden && !S.exporting', null, { timeout: 60000 }); eq(await st(), [true, true, true], 'אחרי ייצוא:');
  eq(await p.evaluate('$("trimReset").disabled'), false, 'שאר הכפתורים חוזרים:');
});
test('גרירת סרטון לתיבה טוענת אותו פעם אחת', async p => {
  await p.evaluate(() => { window.n = 0; const u = URL.createObjectURL; URL.createObjectURL = f => { if (f instanceof File) window.n++; return u.call(URL, f); }; });
  await dropOn(p, '#dropVideo', 'port.mp4'); await L.ready(p); eq(await p.evaluate('n'), 1, 'מספר הטעינות:');
});
test('Guitar Pro פגום אחרי תקין: הערוץ והקאפו של הקודם נעלמים', async p => {
  await L.gp(p, 'two.gp'); eq(await p.evaluate('[$("trackWrap").hidden, $("capoWrap").hidden]'), [false, false]); await L.gp(p, 'bad.gp'); eq(await p.evaluate('[$("trackWrap").hidden, $("capoWrap").hidden, $("chordWrap").hidden]'), [true, true, true]);
});
test('תצוגת פריים בלי כתובית וכרטיסים חצי-שקופים שלא יהיו בייצוא', async p => {
  await p.evaluate('setMode("speech")'); await L.video(p, 'silent.mp4'); await L.start(p);
  const shot = () => p.evaluate(async () => { await showFrame(0.5); const d = fcv.getContext('2d').getImageData(0, 1100, 1080, 300).data; let h = 0; for (let i = 0; i < d.length; i++) h = (h * 31 + d[i]) | 0; return h; });
  await p.evaluate('$("zIg").checked = $("zTt").checked = false'); const a = await shot(); await p.evaluate(() => { const c = { id: 1, t0: 3, t1: 4, words: [] }; setCapText(c, 'שלום לכולם'); S.caps = [c]; }); eq(await shot(), a);
});
test('"בלי חיתוך" מרענן את התמונה', async p => {
  await L.video(p, 'silent.mp4'); await L.gp(p, 'solo.gp'); await L.start(p); await p.evaluate(async () => { S.tIn = 2; syncEdit(); await seekTo(2.3); await new Promise(r => setTimeout(r, 200)); render(); $('trimReset').click(); });
  const a = await hash(p); await p.evaluate('render()'); eq(a === await hash(p), true, 'התמונה מעודכנת:');
});
test('שינוי זמן של כתובית מסדר מחדש את הרשימה', async p => {
  await p.evaluate('setMode("speech")'); await L.video(p, 'silent.mp4'); await L.start(p);
  await p.evaluate(() => { S.caps = [[1, 'א'], [3, 'ב']].map(([t, w], i) => { const c = { id: i + 1, t0: t, t1: t + 1, words: [] }; setCapText(c, w); return c; }); renderCaps(); const r = $('capList').children[0]; r.querySelector('.c1').value = '5.5'; r.querySelector('.c0').value = '4.5'; r.querySelector('.c0').dispatchEvent(new Event('change')); });
  eq(await p.evaluate('S.caps.map(c => c.t0)'), [3, 4.5]); eq(await p.evaluate('[...document.querySelectorAll("#capList .ct")].map(e => e.value)'), ['ב', 'א']);
});
test('"התחלה כאן" בפריטה מציג את הכרטיס מיד', async p => {
  await p.evaluate('setMode("speech")'); await L.video(p, 'silent.mp4'); await L.start(p); await p.evaluate('$("stIn").click()'); eq(await p.evaluate('[!!gfxBoxes.strum, $("stCells").children.length]'), [true, 8]);
});
test('ביטול של סוג הפריטה מחזיר גם את הסוג לזיהוי הבא', async p => {
  await p.evaluate('setMode("speech")'); await L.video(p, 'silent.mp4'); await L.start(p); await p.evaluate('$("stIn").click()'); await p.waitForTimeout(450);
  await p.evaluate('document.querySelector("[data-k=\'16\']").click()'); await p.waitForTimeout(450); await p.evaluate('histGo(-1)'); eq(await p.evaluate('[S.strum.kind, kindSel]'), ['8', '8']);
});
test('צורת אקורד מתמונה לא חוזרת ריקה אחרי רענון', async p => {
  await p.evaluate(() => { S.shapes = { Am: { img: 'i1' }, G: newShape() }; save(); }); await p.reload(); eq(await p.evaluate('Object.keys(S.shapes)'), ['G']);
});
test('רווח על תיבת הקובץ פותח בחירה ולא מנגן', async p => {
  await L.video(p, 'silent.mp4'); await p.evaluate('window.n = 0, vid.addEventListener("play", () => n++), $("inVideo").click = () => {}, $("dropVideo").focus()'); await p.keyboard.press(' '); await p.waitForTimeout(150); eq(await p.evaluate('n'), 0);
});
async function run(T) {                      // שלוש בדיקות במקביל, כל אחת בדפדפן נקי
  await media(); const b = await L.launch(), f = process.argv[2] || '', list = T.filter(t => t.name.includes(f)); let bad = 0, i = 0;
  await Promise.all([0, 1, 2].map(async () => { while (i < list.length) { const t = list[i++], p = await b.page(t.o); let e = null; try { await t.fn(p, b); if (p.errs.length) throw new Error('שגיאת עמוד: ' + p.errs[0]); } catch (x) { e = x; bad++; } console.log(e ? '✗' : '✓', t.name, e ? '\n    ' + String(e.message).slice(0, 300).split('\n')[0] : ''); await p.context().close(); } }));
  console.log(`${list.length - bad}/${list.length}`); await b.close(); process.exit(bad ? 1 : 0);
}
module.exports = { run, eq, near, hash, dropOn };
if (require.main === module) run(T);
