// Abre la app YA INSTALADA con el estilo Video y comprueba que el video se reproduce desde la carpeta de instalacion.
const { _electron: electron } = require(process.env.PW_MODULE);
const path = require('path'), os = require('os'), fs = require('fs');
(async () => {
  const exe = process.argv[2], shots = process.argv[3];
  const app = await electron.launch({ executablePath: exe, args: ['--user-data-dir=' + fs.mkdtempSync(path.join(os.tmpdir(), 'aurora-vid-'))], timeout: 60000 });
  const win = await app.firstWindow();
  await win.waitForFunction(() => document.title.includes('\u2014'), null, { timeout: 30000 });
  await win.evaluate(() => { localStorage.setItem('settings', JSON.stringify({ theme: 'video', bg: 'video' })); localStorage.removeItem('session'); });
  await win.reload();
  await win.waitForFunction(() => document.title.includes('\u2014'), null, { timeout: 30000 });
  const info = () => win.evaluate(() => { const v = document.querySelector('#bgv'); return v ? { paused: v.paused, t: Math.round(v.currentTime * 100) / 100, ready: v.readyState, w: v.videoWidth, src: (v.currentSrc || '').split('/').slice(-3).join('/'), err: v.error && v.error.code } : null; });
  await win.waitForTimeout(3000); const a = await info(); await win.waitForTimeout(1500); const b = await info();
  console.log('VIDEO-INSTALADA ' + JSON.stringify({ a, b }));
  fs.mkdirSync(shots, { recursive: true });
  fs.writeFileSync(path.join(shots, 'instalada-video.png'), await win.screenshot());
  await app.close().catch(() => {});
  if (!(a && b && !b.paused && b.t > a.t && b.w === 1920)) { console.log('FALLO: el video no se reproduce en la app instalada'); process.exit(2); }
  console.log('OK: el video se reproduce en la app instalada'); process.exit(0);
})().catch(e => { console.log('FATAL', String(e.message).split('\n')[0]); process.exit(1); });
