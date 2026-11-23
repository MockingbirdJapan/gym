// v5.9.1 checks — run from the repo root:  node tests/v591.js
// Needs Playwright (npm i -D playwright && npx playwright install chromium).
// Optional: CHROME=/path/to/chrome to use an installed browser instead of Playwright's download.
// Covers: the rest timer can no longer get stuck off. Turning it off asks first, the session screen shows
// a banner while it is off, and Settings has an ON / OFF switch (before, the only switch was on the rest screen).
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright');

const ROOT = path.join(__dirname, '..');
const server = http.createServer((req, res) => {
  res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
  fs.createReadStream(path.join(ROOT, 'index.html')).pipe(res);
});
let pass = 0, fail = 0; const fails = [];
function ok(cond, name, info) { if (cond) pass++; else { fail++; fails.push(name); } console.log((cond ? '  ✓ ' : '  ✗ ') + name + (cond || info === undefined ? '' : '  → ' + JSON.stringify(info))); }
const MON23 = '2026-11-23T19:00:00+09:00';
const SKIP_FIXES = ['gym_v4_migrated', 'gym_bars_0928', 'gym_dur_seeded', 'gym_fix_b0921', 'gym_fix_v52off', 'gym_fix_v53test', 'gym_fix_v54', 'gym_satfix', 'gym_fix_v56'];
async function page(browser, off) {
  const ctx = await browser.newContext({ timezoneId: 'Asia/Tokyo', viewport: { width: 390, height: 844 } });
  const pg = await ctx.newPage();
  await pg.clock.setFixedTime(new Date(MON23));
  pg._errs = []; pg.on('pageerror', e => pg._errs.push(e.message));
  await pg.route('**/notion-proxy**', r => r.fulfill({ status: 503, body: '{}' }));
  await pg.goto(URL);
  await pg.evaluate(([skip, off]) => { localStorage.clear(); skip.forEach(k => localStorage.setItem(k, '1'));
    localStorage.setItem('gym_profile', 'V'); localStorage.setItem('gym_key', 'dummy'); localStorage.setItem('gym_db', 'dummy');
    if (off) localStorage.setItem('gym_rest_enabled', 'false'); }, [SKIP_FIXES, off]);
  await pg.reload(); await pg.waitForTimeout(300);
  return pg;
}
// log the bench warm-up and first two working sets through the real modal path; return the screen after each
const FLOW = `(() => { const scr = () => document.querySelector('.screen.active').id; beginSession('MON'); startLive();
  const ex = S.exercises.find(e => e.exId === 'bench_bd'); const ei = S.exercises.indexOf(ex); const out = [];
  [0, 1, 2].forEach(si => { openModal(ei, si); S.currentReps = 3; S.currentRpe = 8; logSet(); out.push(scr()); if (scr() === 'screen-rest') skipRest(); });
  return out; })()`;
let URL;
(async () => {
  await new Promise(r => server.listen(0, r));
  URL = `http://127.0.0.1:${server.address().port}/`;
  const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
  let p, r;

  console.log('Rest timer on (default)');
  p = await page(browser, false);
  r = await p.evaluate(FLOW);
  ok(r.every(x => x === 'screen-rest'), 'warm-up → S1 and every working set open the rest timer', r);
  r = await p.evaluate(() => document.getElementById('session-body').textContent);
  ok(!/REST TIMER IS OFF/.test(r), 'no "rest timer is off" banner while it is on');
  await p.close();

  console.log('Turning it off from the rest screen asks first');
  p = await page(browser, false);
  r = await p.evaluate(() => { beginSession('MON'); startLive(); const ex = S.exercises.find(e => e.exId === 'bench_bd'); const ei = S.exercises.indexOf(ex);
    openModal(ei, 1); S.currentReps = 3; S.currentRpe = 8; logSet();
    toggleRestEnabled(); const asked = document.getElementById('confirm-overlay').classList.contains('open'); const still = S.restEnabled;
    document.getElementById('confirm-ok').click(); return { asked, still, now: S.restEnabled, saved: localStorage.getItem('gym_rest_enabled') }; });
  ok(r.asked && r.still === true, 'tapping the link opens a confirm and does not switch it off yet', r);
  ok(r.now === false && r.saved === 'false', 'confirming switches it off (and saves it)', r);
  await p.close();

  console.log('Stuck off (the 23 Nov state) → visible and recoverable');
  p = await page(browser, true);
  r = await p.evaluate(FLOW);
  ok(r.every(x => x === 'screen-session'), 'reproduces the bug: saved "off" means no timer after warm-up or working sets', r);
  r = await p.evaluate(() => { renderSession(); const b = document.querySelector('#session-body .rest-off-warn'); const t = b && b.textContent; if (b) b.click();
    return { t, on: S.restEnabled, saved: localStorage.getItem('gym_rest_enabled'), banner: !!document.querySelector('#session-body .rest-off-warn') }; });
  ok(/REST TIMER IS OFF/.test(r.t || ''), 'session screen shows "REST TIMER IS OFF · tap to turn it on"', r.t);
  ok(r.on === true && r.saved === 'true' && !r.banner, 'tapping the banner turns it back on and the banner goes away', r);
  r = await p.evaluate(() => { const ex = S.exercises.find(e => e.exId === 'bench_bd'); const ei = S.exercises.indexOf(ex);
    openModal(ei, 3); S.currentReps = 3; S.currentRpe = 8; logSet(); return document.querySelector('.screen.active').id; });
  ok(r === 'screen-rest', 'the next set opens the rest timer again', r);
  await p.close();

  console.log('Settings switch');
  p = await page(browser, true);
  r = await p.evaluate(() => { show('settings'); renderSettings();
    const btn = [...document.querySelectorAll('#settings-body button')].find(b => b.textContent === 'ON' && /setRestEnabled\(true\)/.test(b.getAttribute('onclick')));
    if (btn) btn.click(); const on = S.restEnabled;
    const off = [...document.querySelectorAll('#settings-body button')].find(b => /setRestEnabled\(false\)/.test(b.getAttribute('onclick') || ''));
    return { found: !!btn, on, offActive: off && off.classList.contains('lay-on'), onActive: [...document.querySelectorAll('#settings-body button')].find(b => /setRestEnabled\(true\)/.test(b.getAttribute('onclick') || '')).classList.contains('lay-on') }; });
  ok(r.found && r.on === true, 'Settings → REST TIMER → Enabled has an ON button that works', r);
  ok(r.onActive && !r.offActive, 'the switch re-renders and shows ON as selected', r);
  ok(p._errs.length === 0, 'no page errors', p._errs);
  await p.close();

  await browser.close(); server.close();
  console.log(`\n${pass} passed, ${fail} failed`); if (fail) { console.log('FAILED:\n - ' + fails.join('\n - ')); process.exit(1); }
})();
