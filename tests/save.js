// בדיקות לשמירה האוטומטית. הרצה: node save.js [חלק משם הבדיקה]
const { run, eq, hash, dropOn } = require('./regress'), L = require('./lib'), { M } = L, { ff } = require('./media'), fs = require('fs');
const T = [], test = (name, fn, o) => T.push({ name, fn, o });
const saved = async p => { await p.waitForTimeout(900); await p.waitForFunction('!PR.busy && !S.audioBusy'); await p.waitForTimeout(150); };
const again = async p => { await p.reload(); await p.waitForSelector('#resume:not([hidden])'); };      // "סגרתי ופתחתי מחדש"
const go = async p => { await p.click('#resumeGo'); await p.waitForFunction('$("resume").hidden && !PR.loading', null, { timeout: 60000 }); await p.waitForTimeout(150); };
const keys = p => p.evaluate('projTx("readonly", (s, o) => { const q = s.getAllKeys(); q.onsuccess = () => { o.v = q.result.length; }; })');
const state = p => p.evaluate('snap().j'), at = (p, t) => p.evaluate(async t => { await seekTo(t); await new Promise(r => setTimeout(r, 200)); }, t);
const big = () => { const f = M('big.mp4'); if (!fs.existsSync(f)) fs.writeFileSync(f, Buffer.concat([fs.readFileSync(M('port.mp4')), Buffer.from([0, 0x7a, 0x12, 0, 0x66, 0x72, 0x65, 0x65]), Buffer.alloc(8e6 - 8, 1)])); return f; };      // port.mp4 עם 8MB מילוי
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
  await quota(3e6); await L.video(p, big()); await L.gp(p, 'solo.gp'); await L.start(p); await p.waitForSelector('#saveNote:not([hidden])'); eq(await p.evaluate('$("saveNote").textContent'), 'אין מקום בדפדפן לסרטון. כל השאר נשמר');
  eq(await p.evaluate('(r => [r.height < 45, r.left >= 0, r.right <= innerWidth])($("saveNote").getBoundingClientRect())'), [true, true, true], 'שורה אחת:');
  await p.evaluate('S.tIn = 1.1, S.tOut = 5, syncEdit(), setOffset(1.7), $("song").value = "שלי", histPush(), projMark()'); await saved(p); const a = await state(p);
  await again(p); await go(p); eq(await state(p), a); eq(await p.evaluate('[!!S.videoFile, !!S.timeline, startEl.classList.contains("show"), $("fnVideo").textContent]'), [false, true, true, 'הסרטון לא נשמר. בחרו שוב: big.mp4']);
  await L.video(p, big()); await p.waitForTimeout(200); eq(await state(p), a); eq(await p.evaluate('[S.videoName, PR.want, PR.back]'), ['big', null, null]);
}, { phone: true });
test('החלפת סרטון כשיש מקום רק לאחד: החדש נשמר במקום הקודם', async p => {
  const c = await p.context().newCDPSession(p); await c.send('Storage.overrideQuotaForOrigin', { origin: new URL(p.url()).origin, quotaSize: 14e6 });
  const two = M('big2.mp4'); fs.copyFileSync(big(), two); await L.video(p, big()); await L.start(p); await saved(p); await L.video(p, two); await saved(p); eq(await p.evaluate('[PR.full, $("saveNote").hidden]'), [null, true]); await again(p); await go(p); eq(await p.evaluate('[S.videoName, !!S.videoFile]'), ['big2', true]);
});
test('בלי IndexedDB האפליקציה עובדת כרגיל', async p => {
  await p.addInitScript(() => { indexedDB.open = () => { throw new Error('no idb'); }; }); await p.reload(); await L.video(p, 'silent.mp4'); await L.start(p); await saved(p);
  eq(await p.evaluate('[$("exportBtn").disabled, $("saveNote").textContent, $("resume").hidden]'), [false, 'השמירה האוטומטית לא עובדת בדפדפן הזה', true]);
});
test('גרירת קובץ כשהשאלה פתוחה מתחילה פרויקט חדש', async p => { await L.video(p, 'port.mp4'); await saved(p); await again(p); await dropOn(p, null, 'land.mp4'); await L.ready(p); eq(await p.evaluate('[S.videoName, $("resume").hidden]'), ['land', true]); });
test('כל מה שנוסף מאז v40 חוזר, גם כשההגדרות בדפדפן השתנו בינתיים', async p => {
  await L.video(p, 'land.mp4'); await L.gp(p, 'two.gp'); await L.start(p);
  await p.evaluate(() => { Object.assign(S, { endMode: 'video', tabTop: true, tabMove: 'pages', fullRight: true, showSide: false, showSong: false, showPill: false, readyOn: false, titleAnim: TITLE_ANIMS[TITLE_ANIMS.length - 1].id, soloBox: 'text', soloText: 'סולו', markStyle: 'num', capsOn: false, social: true, platform: 'tt' }); S.capPos.size = 100; save(); setCfgOverride({ style: 'classic' }); $('chordOn').click(); $('capoOn').click(); $('stSens').value = 80; $('cleanBtn').click(); histPush(); projMark(); });
  await saved(p); const all = () => p.evaluate('JSON.stringify([snap().j, PERSIST.map(k => S[k]), $("stSens").value, showPrev, CFG.style, document.body.className, S.timeline.tuningNames])'), a = await all();
  await p.evaluate('localStorage.clear()'); await again(p); await go(p); const got = JSON.parse(await all()), want = JSON.parse(a);
  eq(got[0], want[0]); eq(got[2], want[2], 'רגישות:'); eq(got[3], want[3], 'רק טאבים:'); eq(got[4], 'classic'); eq(got[5], want[5], 'מצב הדף:'); eq(got[6], want[6]);
});
test('"המשך" ואז סרטון אחר: שום דבר מהעריכה של הקודם לא עובר אליו', async p => {
  await p.click('.mode[data-mode=speech]'); await L.video(p, 'port.mp4'); await L.start(p); await p.evaluate('runAnalyze()');
  await p.evaluate(() => { S.tIn = 1, S.tOut = 4, S.gainDb = 4, S.zoom = 2, S.chords = [{ t0: 1, t1: 2, name: 'Am' }]; const c = { id: 1, t0: 1, t1: 2, words: [] }; setCapText(c, 'שלום'); S.caps = [c]; renderChords(); renderCaps(); syncEdit(); setOffset(3); });
  await saved(p); await again(p); await go(p); eq(await p.evaluate('[S.caps.length, S.chords.length, !!S.strum, S.tIn, S.gainDb]'), [1, 1, true, 1, 4], 'ההמשך עצמו:');
  await L.video(p, 'silent.mp4'); const clean = () => p.evaluate('[S.caps.length, S.chords.length, !!S.strum, S.tIn, S.tOut, S.gainDb, S.zoom, S.offset, $("capList").children.length]'); eq(await clean(), [0, 0, false, 0, null, 0, 1, 0, 0]);
  await saved(p); await again(p); await go(p); eq(await clean(), [0, 0, false, 0, null, 0, 1, 0, 0], 'אחרי רענון:'); eq(await p.evaluate('S.videoName'), 'silent');
});
test('"התחל חדש" ואז סרטון חדש: בלי העריכה של הקודם', async p => {
  await p.click('.mode[data-mode=speech]'); await L.video(p, 'port.mp4'); await L.start(p); await p.evaluate(() => { S.tIn = 1, S.chords = [{ t0: 1, t1: 2, name: 'Am' }]; renderChords(); setOffset(3); $('song').value = 'ישן'; histPush(); projMark(); }); await saved(p);
  await again(p); await p.click('#resumeNew'); await p.click('.mode[data-mode=speech]'); await L.video(p, 'silent.mp4'); eq(await p.evaluate('[S.chords.length, S.tIn, S.offset, $("song").value]'), [0, 0, 0, '']);
});
test('אחרי "המשך": החלפת סוג הפריטה לא מרוקנת את התבנית ולא מוחקת אקורדים', async p => {
  await p.click('.mode[data-mode=speech]'); await L.video(p, 'port.mp4'); await L.start(p); await p.evaluate('runAnalyze()'); await p.evaluate(() => { S.chords = [{ t0: 1, t1: 2, name: 'Em' }]; renderChords(); }); await saved(p); await again(p); await go(p);
  await p.evaluate('document.querySelector("[data-k=\'16\']").click()'); await p.waitForFunction('!!AN && !$("gfxAnalyze").disabled', null, { timeout: 30000 }); await p.waitForTimeout(100);
  eq(await p.evaluate('[S.strum.kind, S.strum.pat.length, S.strum.pat.some(x => x !== "-"), S.chords.map(c => c.name)]'), ['16', 16, true, ['Em']]);
});
test('כרטיס פריטה מתמונה חוזר', async p => {
  await p.click('.mode[data-mode=speech]'); await L.video(p, 'silent.mp4'); await L.start(p); await p.evaluate('imgTarget = "strum"'); await p.setInputFiles('#inImg', png()); await p.waitForFunction('S.strum && S.strum.img'); await at(p, 1); await saved(p); const h = await hash(p);
  await again(p); await go(p); eq(await p.evaluate('!!S.imgs[S.strum.img]'), true); eq(await hash(p), h, 'תמונה:');
});
test('קובץ פגום לא דורס את הפרויקט השמור', async p => {
  await L.video(p, 'port.mp4'); await L.gp(p, 'solo.gp'); await L.start(p); await p.evaluate('S.tIn = 1.2, syncEdit(), histPush(), projMark()'); await saved(p);
  await p.setInputFiles('#inVideo', M('bad.mp4')); await p.waitForSelector('#fnVideo .err', { state: 'attached' }); await saved(p); await again(p); await go(p); eq(await p.evaluate('[S.videoName, S.tIn, !!S.score]'), ['port', 1.2, true]);
});
test('אחרי "המשך" אפשר לייצא', async p => {
  await L.video(p, 'silent.mp4'); await L.gp(p, 'solo.gp'); await L.start(p); await p.evaluate('S.fps = 30, S.tOut = 1, save(), syncEdit(), histPush(), projMark()'); await saved(p); await again(p); await go(p);
  await p.click('#exportBtn'); await p.waitForFunction('!$("mDownload").hidden && !S.exporting', null, { timeout: 60000 }); eq(await p.evaluate('shareFile.size > 10000'), true);
}, { q: '?codec=vp9' });
for (const phone of [true, false]) for (const scheme of ['dark', 'light']) test(`החלון והשורה נכנסים למסך: ${phone ? 'טלפון' : 'מחשב'}, ${scheme}`, async p => {
  await p.evaluate(t => { document.querySelector('.sw.' + t).click(); }, scheme); await L.video(p, 'port.mp4'); await L.start(p); await saved(p); await again(p);
  const box = () => p.evaluate(() => { const r = [$('resume').firstElementChild, $('resumeGo'), $('resumeNew')].map(e => e.getBoundingClientRect()); return [r.every(b => b.width > 40 && b.left >= 0 && b.right <= innerWidth && b.top >= 0 && b.bottom <= innerHeight), document.documentElement.scrollWidth <= innerWidth, document.elementFromPoint(r[1].x + 5, r[1].y + 5).id]; });
  eq(await box(), [true, true, 'resumeGo']); if (process.env.SHOTS) await p.screenshot({ path: `${process.env.SHOTS}/${phone ? 'phone' : 'desk'}-${scheme}.png` });
  await go(p); await p.evaluate('projNote("אין מקום בדפדפן לסרטון. כל השאר נשמר")'); eq(await p.evaluate('(r => [r.height < 45, r.left >= 0, r.right <= innerWidth])($("saveNote").getBoundingClientRect())'), [true, true, true], 'שורה אחת:'); if (process.env.SHOTS) await p.screenshot({ path: `${process.env.SHOTS}/${phone ? 'phone' : 'desk'}-${scheme}-note.png` });
}, { phone, scheme });
run(T);
