// יוצר את קובצי הבדיקה (פעם אחת, לתיקייה media שלא נשמרת בגיט). דורש ffmpeg במחשב
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const DIR = path.join(__dirname, 'media'), M = n => path.join(DIR, n);
const ff = (...a) => execFileSync('ffmpeg', ['-v', 'error', '-y', ...a], { maxBuffer: 1 << 30 });
// בליפ והבזק לבן ביחד, בשנייה 1.0, 1.5, 2.0…
const beep = vol => `aevalsrc='${vol}*(0.5*sin(2*PI*660*t)*exp(-18*mod(t,0.5))*gte(t,1)*lt(mod(t,0.5),0.25)+0.0015*sin(2*PI*90*t))':s=48000`;
const clip = (name, size, fps, dur, vol = 1) => ff('-f', 'lavfi', '-i', `testsrc2=s=${size}:r=${fps}:d=${dur},drawbox=0:0:iw:ih:white:fill:enable='gte(t,0.999)*lt(mod(t+0.001,0.5),0.07)'`,
  ...(vol ? ['-f', 'lavfi', '-i', `${beep(vol)}:d=${dur}`, '-c:a', 'aac', '-b:a', '160k'] : []), '-c:v', 'libx264', '-preset', 'veryfast', '-pix_fmt', 'yuv420p', '-g', '30', M(name));
async function media() {
  if (fs.existsSync(M('done'))) return DIR;
  fs.mkdirSync(DIR, { recursive: true });
  clip('port.mp4', '720x1280', 30, 6); clip('quiet.mp4', '720x1280', 30, 6, 0.1); clip('land.mp4', '1280x720', '30000/1001', 5); clip('silent.mp4', '720x1280', 30, 6, 0);
  ff('-display_rotation', '90', '-i', M('land.mp4'), '-c', 'copy', M('rot.mov'));
  ff('-i', M('port.mp4'), '-itsoffset', '0.4', '-i', M('port.mp4'), '-map', '0:v', '-map', '1:a', '-c', 'copy', M('late.mp4'));
  fs.writeFileSync(M('bad.mp4'), Buffer.alloc(50000, 7)); fs.writeFileSync(M('bad.gp'), Buffer.alloc(3000, 7));
  const A = await import(path.join(__dirname, 'node_modules/@coderline/alphatab/dist/alphaTab.core.mjs'));
  const gp = (name, tex) => { const s = new A.Settings(); fs.writeFileSync(M(name), new A.exporter.Gp7Exporter().export(A.importer.ScoreLoader.loadAlphaTex(tex, s), s)); };
  gp('solo.gp', '\\title "Test Riff" \\artist "Dean Band" \\tempo 120 . \\track "Lead" \\staff {tabs} \\tuning E4 B3 G3 D3 A2 E2 \\ks eb 3.3.4 5.3{h}.4 7.3.4 5.2{b (0 4)}.4 | 0.6.8 3.6.8 5.6.8 3.6.8 7.5.4 (5.4 7.3).4 | 3.3.2 r.2 | 12.1.1');
  gp('two.gp', '\\title "Second Song" \\tempo 90 . \\track "Rhythm" \\staff {tabs} \\tuning E4 B3 G3 D3 A2 D2 \\capo 2 \\chord ("Am" 0 1 2 2 0 x) \\chord ("G" 3 0 0 0 2 3) (0.1 1.2 2.3 2.4 0.5).4{ch "Am"} (0.1 1.2 2.3 2.4 0.5).4 (3.1 0.2 0.3 0.4 2.5 3.6).2{ch "G"} | 2.4.4 3.4.4 2.4.2 \\track "Bass" \\staff {tabs} \\tuning G2 D2 A1 E1 3.4.4 3.4.4 5.3.2 | 3.4.1');
  gp('noname.gp', '\\tempo 100 . \\staff {tabs} 1.1.4 2.1.4 3.1.4 4.1.4');
  fs.writeFileSync(M('done'), ''); return DIR;
}
module.exports = { media, M, ff };
