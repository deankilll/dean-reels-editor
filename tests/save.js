// בדיקות לשמירה האוטומטית. הרצה: node save.js [חלק משם הבדיקה]
const { run, eq, hash, dropOn } = require('./regress'), L = require('./lib'), { M } = L, { ff } = require('./media'), fs = require('fs');
const T = [], test = (name, fn, o) => T.push({ name, fn, o });
const saved = async p => { await p.waitForTimeout(900); await p.waitForFunction('!PR.busy && !S.audioBusy'); await p.waitForTimeout(150); };
const again = async p => { await p.reload(); await p.waitForSelector('#resume:not([hidden])'); };      // "סגרתי ופתחתי מחדש"
const go = async p => { await p.click('#resumeGo'); await p.waitForFunction('$("resume").hidden && !PR.loading', null, { timeout: 60000 }); await p.waitForTimeout(150); };
const keys = p => p.evaluate('projTx("readonly", (s, o) => { const q = s.getAllKeys(); q.onsuccess = () => { o.v = q.result.length; }; })');
const state = p => p.evaluate('snap().j'), at = (p, t) => p.evaluate(async t => { await seekTo(t); await new Promise(r => setTimeout(r, 200)); }, t);
const png = () => ({ name: 'תגובה.png', mimeType: 'image/png', buffer: ff('-f', 'lavfi', '-i', 'testsrc2=s=300x200:d=1', '-frames:v', '1', '-f', 'image2pipe', '-c:v', 'png', '-') });

test('בפתיחה ראשונה אין שאלה', async p => { await p.waitForTimeout(300); eq(await p.evaluate('[$("resume").hidden, startEl.classList.contains("show")]'), [true, true]); });
test('טאב: הכול חוזר, כולל התמונה על המסך', async p => {
  await L.video(p, 'land.mp4'); await L.gp(p, 'two.gp'); await L.start(p); await p.setInputFiles('#inReq', png()); await p.waitForFunction('!!reqImg');
  await p.evaluate(() => { S.tIn = 0.6; S.tOut = 4.2; syncEdit(); setOffset(1.234); S.zoom = 1.4; S.px = 90; S.gainDb = 3; S.pps = 520; S.fps = 30; S.titleHoldSec = 1.5; S.trackIdx = 1; S.timeline = buildTimeline(S.score, 1, true); $('song').value = 'שיר שלי'; $('title').value = 'פתיח'; $('tuning').value = 'Drop D'; cfgSet('title.bigFont', 90); cfgSet('request.showMode', 'always'); document.querySelector('.sw.light').click(); render(); });
  await at(p, 2.5); await p.click('#panels', { position: { x: 5, y: 5 } }); await saved(p); const a = await state(p), h = await hash(p);
  await again(p); await go(p); eq(await state(p), a); eq(await hash(p), h, 'תמונה:');
  eq(await p.evaluate('[S.videoName, S.timeline.stringCount, +$("track").value, vid.currentTime, !!reqImg, startEl.classList.contains("show"), $("exportBtn").disabled]'), ['land', 4, 1, 2.5, true, false, false]);
});
test('דיבור: כתוביות, אקורדים, פריטה וכרטיס מתמונה חוזרים', async p => {
  await p.click('.mode[data-mode=speech]'); await L.video(p, 'port.mp4'); await L.start(p); await p.evaluate('runAnalyze()');
  await p.evaluate(async () => { S.chords = [{ t0: 1, t1: 2, name: 'Am' }, { t0: 2, t1: 4, name: 'G' }]; imgTarget = 'Am'; S.capo = 2; S.capoSet = true; S.caps = [1, 2].map((t, i) => { const c = { id: i + 7, t0: t, t1: t + 1, words: [] }; setCapText(c, 'שלום עולם'); return c; }); renderChords(); renderCaps(); render(); });
  await p.setInputFiles('#inImg', png()); await p.waitForFunction('S.shapes.Am && S.shapes.Am.img'); await at(p, 1.5); await saved(p); const a = await state(p), h = await hash(p);
  await again(p); await go(p); eq(await state(p), a); eq(await hash(p), h, 'תמונה:'); eq(await p.evaluate('[S.mode, S.capoSet, !!S.strum]'), ['speech', true, true]);
  await p.evaluate('$("stDetect").click()'); await p.waitForFunction('!!AN && !$("gfxAnalyze").disabled', null, { timeout: 30000 }); eq(await p.evaluate('S.chords.map(c => c.name)'), ['Am', 'G'], 'זיהוי פריטה לא מוחק אקורדים:');
});
test('ממשיכים לערוך אחרי "המשך": גם זה נשמר, וביטול עובד', async p => {
  await L.video(p, 'silent.mp4'); await L.gp(p, 'solo.gp'); await L.start(p); await saved(p); await again(p); await go(p);
  await p.evaluate('$("song").value = "חדש", $("song").dispatchEvent(new Event("input", { bubbles: true }))'); await saved(p); await again(p); await go(p); eq(await p.evaluate('$("song").value'), 'חדש');
  await p.evaluate('$("namesBtn").click()'); await p.waitForTimeout(450); await p.click('#undoBtn'); eq(await p.evaluate('S.showNames'), true); await saved(p); await again(p); await go(p); eq(await p.evaluate('S.showNames'), true);
});
test('"התחל חדש": מסך נקי, השמירה נשארת עד שנטען קובץ חדש, ואז פרויקט אחד בלבד', async p => {
  await L.video(p, 'port.mp4'); await L.gp(p, 'solo.gp'); await L.start(p); await saved(p); eq(await keys(p), 3); await again(p); await p.click('#resumeNew'); eq(await p.evaluate('[!!S.videoFile, !!S.score, startEl.classList.contains("show")]'), [false, false, true]);
  await saved(p); await again(p); await p.click('#resumeNew'); await L.video(p, 'land.mp4'); await L.start(p); await saved(p); eq(await keys(p), 2); await again(p); await go(p); eq(await p.evaluate('[S.videoName, !!S.score]'), ['land', false]);
});
test('סגירה מיד אחרי שינוי: השינוי נשמר', async p => {
  await L.video(p, 'silent.mp4'); await L.start(p); await saved(p); await p.evaluate('$("title").value = "רגע אחרון", $("title").dispatchEvent(new Event("input", { bubbles: true }))'); await again(p); await go(p); eq(await p.evaluate('$("title").value'), 'רגע אחרון');
});
test('אין מקום לסרטון: שורה אחת, השאר נשמר, ובחירה חוזרת מחזירה את העריכה', async (p, b) => {
  const c = await p.context().newCDPSession(p), quota = n => c.send('Storage.overrideQuotaForOrigin', { origin: new URL(p.url()).origin, quotaSize: n });
  const big = M('big.mp4'); if (!fs.existsSync(big)) fs.writeFileSync(big, Buffer.concat([fs.readFileSync(M('port.mp4')), Buffer.concat([Buffer.from([0, 0x7a, 0x12, 0, 0x66, 0x72, 0x65, 0x65]), Buffer.alloc(8e6 - 8, 1)])]));
  await quota(3e6); await L.video(p, big); await L.gp(p, 'solo.gp'); await L.start(p); await p.waitForSelector('#saveNote:not([hidden])'); eq(await p.evaluate('$("saveNote").textContent'), 'אין מקום בדפדפן לסרטון. כל השאר נשמר');
  eq(await p.evaluate('(r => [r.height < 45, r.left >= 0, r.right <= innerWidth])($("saveNote").getBoundingClientRect())'), [true, true, true], 'שורה אחת:');
  await p.evaluate('S.tIn = 1.1, S.tOut = 5, syncEdit(), setOffset(1.7), $("song").value = "שלי", histPush(), projMark()'); await saved(p); const a = await state(p);
  await again(p); await go(p); eq(await state(p), a); eq(await p.evaluate('[!!S.videoFile, !!S.timeline, startEl.classList.contains("show"), $("fnVideo").textContent]'), [false, true, true, 'הסרטון לא נשמר. בחרו שוב: big.mp4']);
  await L.video(p, big); await p.waitForTimeout(200); eq(await state(p), a); 
}, { phone: true });
test('בלי IndexedDB האפליקציה עובדת כרגיל', async p => {
  await p.addInitScript(() => { indexedDB.open = () => { throw new Error('no idb'); }; }); await p.reload(); await L.video(p, 'silent.mp4'); await L.start(p); await saved(p);
  eq(await p.evaluate('[$("exportBtn").disabled, $("saveNote").textContent, $("resume").hidden]'), [false, 'השמירה האוטומטית לא עובדת בדפדפן הזה', true]);
});
test('גרירת קובץ כשהשאלה פתוחה מתחילה פרויקט חדש', async p => { await L.video(p, 'port.mp4'); await saved(p); await again(p); await dropOn(p, null, 'land.mp4'); await L.ready(p); eq(await p.evaluate('[S.videoName, $("resume").hidden]'), ['land', true]); });
run(T);
