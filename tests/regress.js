// בדיקה לכל באג שתוקן. הרצה: node regress.js [חלק משם הבדיקה]. מול גרסה ישנה: APP=../versions/reels-editor-v40.html node regress.js
const { media } = require('./media'), L = require('./lib'), { M } = L;
const T = [], test = (name, fn, o) => T.push({ name, fn, o }), eq = (a, b, m = '') => { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(`${m} קיבלתי ${JSON.stringify(a)} במקום ${JSON.stringify(b)}`); };
const near = (a, b, d, m = '') => { if (!(Math.abs(a - b) <= d)) throw new Error(`${m} קיבלתי ${a} במקום ${b}`); };
const hash = p => p.evaluate(() => { const d = ctx.getImageData(0, 0, W, H).data; let h = 0; for (let i = 0; i < d.length; i += 4) h = (h * 31 + d[i] + d[i + 1] * 3 + d[i + 2] * 7) | 0; return h; });
const dropOn = (p, sel, name) => p.evaluate(async ([sel, b64, name]) => { const f = new File([Uint8Array.from(atob(b64), c => c.charCodeAt(0))], name, { type: 'video/mp4' }), dt = new DataTransfer(); dt.items.add(f); (sel ? document.querySelector(sel) : document.body).dispatchEvent(new DragEvent('drop', { dataTransfer: dt, bubbles: true, cancelable: true })); }, [sel, require('fs').readFileSync(M(name)).toString('base64'), name]);

module.exports = { T, test, eq, near, hash, dropOn };

if (require.main === module) (async () => {
  await media(); const b = await L.launch(), f = process.argv[2] || '', list = T.filter(t => t.name.includes(f)); let bad = 0, i = 0;
  await Promise.all([0, 1, 2].map(async () => { while (i < list.length) { const t = list[i++], p = await b.page(t.o); let e = null; try { await t.fn(p, b); if (p.errs.length) throw new Error('שגיאת עמוד: ' + p.errs[0]); } catch (x) { e = x; bad++; } console.log(e ? '✗' : '✓', t.name, e ? '\n    ' + String(e.message).slice(0, 300).split('\n')[0] : ''); await p.context().close(); } }));
  console.log(`${list.length - bad}/${list.length}`); await b.close(); process.exit(bad ? 1 : 0);
})();
