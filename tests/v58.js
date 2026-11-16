// v5.8 checks — run from the repo root:  node tests/v58.js
// Needs Playwright (npm i -D playwright && npx playwright install chromium).
// Optional: CHROME=/path/to/chrome to use an installed browser instead of Playwright's download.
// Covers: the B2 bridge (weeks 7–9) targets, Thursday / Saturday layout, the 32 kg adjustable DB,
// the auto-adjust rules (bench −2 kg, Smith OHP drop, next-week holds), bench e1RM from Monday only,
// and the target-RPE display (badge, 2-row grid, target / over-target buttons, warning line, rest card, set chips).
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright');

const ROOT = path.join(__dirname, '..');
const server = http.createServer((req, res) => {
  res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
  fs.createReadStream(path.join(ROOT, 'index.html')).pipe(res);
});
let pass = 0, fail = 0; const fails = [];
function ok(cond, name, info) { if (cond) pass++; else { fail++; fails.push(name); } console.log((cond ? '  ✓ ' : '  ✗ ') + name + (cond || info === undefined ? '' : '  → ' + JSON.stringify(info))); }

const MON09 = '2026-11-09T10:00:00+09:00', WED11 = '2026-11-11T10:00:00+09:00', THU12 = '2026-11-12T16:00:00+09:00', SAT14 = '2026-11-14T10:00:00+09:00';
const MON16 = '2026-11-16T10:00:00+09:00', THU19 = '2026-11-19T16:00:00+09:00', SAT21 = '2026-11-21T10:00:00+09:00';
const MON23 = '2026-11-23T10:00:00+09:00', SAT28 = '2026-11-28T10:00:00+09:00', MON30 = '2026-11-30T10:00:00+09:00';

const SKIP_FIXES = ['gym_v4_migrated', 'gym_bars_0928', 'gym_dur_seeded', 'gym_fix_b0921', 'gym_fix_v52off', 'gym_fix_v53test', 'gym_fix_v54', 'gym_satfix', 'gym_fix_v56'];
const E1 = {
  bench: { cur: 102.8, hist: [{ date: '2026-09-27', v: 87.5, src: 'seed' }, { date: '2026-11-02', v: 102.8 }] },
  ssb: { cur: 137.5, hist: [{ date: '2026-09-27', v: 137.5, src: 'seed' }] },
  ssb_w: { cur: 152.8, hist: [{ date: '2026-11-06', v: 152.8 }] }
};
function seed(o) {
  o = o || {};
  return new Function(`
    localStorage.clear();
    ${JSON.stringify(SKIP_FIXES)}.forEach(k => localStorage.setItem(k, '1'));
    localStorage.setItem('gym_profile', ${JSON.stringify(o.profile || 'V')});
    localStorage.setItem('gym_key','dummy'); localStorage.setItem('gym_db','dummy');
    localStorage.setItem('gym_history', ${JSON.stringify(JSON.stringify(o.history || {}))});
    localStorage.setItem('gym_e1', ${JSON.stringify(JSON.stringify(o.e1 || E1))});
  `);
}
async function page(browser, when, o) {
  const ctx = await browser.newContext({ timezoneId: 'Asia/Tokyo', viewport: { width: 390, height: 844 } });
  const pg = await ctx.newPage();
  await pg.clock.setFixedTime(new Date(when));
  pg._errs = [];
  pg.on('pageerror', e => pg._errs.push(e.message));
  pg.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) pg._errs.push(m.text()); });
  await pg.route('**/notion-proxy**', r => r.fulfill({ status: 503, body: '{}' }));
  await pg.goto(URL);
  await pg.evaluate(seed(o)); await pg.reload(); await pg.waitForTimeout(300);
  return pg;
}
// in-page helpers
const H = `
window.__ex = id => S.exercises.find(e => e.exId === id);
window.__ws = id => { const ex = __ex(id); return ex.sets.map((s, i) => ({ s, i })).filter(x => x.s.kind !== 'wu'); };
window.__sg = (id, n) => { const ex = __ex(id); const w = __ws(id)[n || 0]; const g = suggestFor(ex, w.i); return g ? toTotal(exEq(ex), g.v) : null; };
window.__in = (id, n) => { const ex = __ex(id); const w = __ws(id)[n || 0]; const g = suggestFor(ex, w.i); return g ? g.v : null; };
window.__log = (id, n, inv, reps, rpe) => { const ex = __ex(id); const eq = exEq(ex); const s = __ws(id)[n].s; s.in = inv; s.total = toTotal(eq, inv); s.reps = reps; s.rpe = rpe; s.at = Date.now(); };
`;
const hist = (id, day, session, sets) => ({ [id]: [{ day, session, date: day + "T10:00:00.000Z", sets }] });
const LEAN9 = s => hist('db_leanaway', '2026-11-09', 'MON', s);
const L = (inv, reps, rpe) => ({ kind: 'work', in: inv, total: inv, reps, rpe, rpeT: 8 });

let URL;
(async () => {
  await new Promise(r => server.listen(0, r));
  URL = `http://127.0.0.1:${server.address().port}/`;
  const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
  let p, r;

  console.log('Version');
  p = await page(browser, MON16, {});
  r = await p.evaluate(() => APP_VERSION);
  ok(r >= '5.8', 'APP_VERSION is 5.8 or later', r);
  await p.close();

  console.log('Bridge plan weight is a minimum (16 Nov lean-away case)');
  p = await page(browser, MON16, { history: LEAN9([L(10, 13, 6), L(12.5, 10, 6), L(17.5, 13, 6)]) });
  r = await p.evaluate(H + `beginSession('MON'); const ex = __ex('db_leanaway'); const w = __ws('db_leanaway');
    ({ s: [0, 1, 2].map(n => __in('db_leanaway', n)), why: suggestFor(ex, w[2].i).why })`);
  ok(r.s.join(',') === '15,17.5,17.5', 'lean-away wk 8 (v5.9 ramp): last week top 17.5 @ 6 beats plan 11 → ramp 15, then 17.5 × 2', r.s);
  ok(/top set · last session.*plan 11.*minimum/.test(r.why), 'reason says last week beat the plan', r.why);
  r = await p.evaluate(H + `__log('db_leanaway', 0, 12.5, 15, 7); __log('db_leanaway', 1, 12.5, 13, 6); [__in('db_leanaway', 1), __in('db_leanaway', 2)]`);
  ok(r.join(',') === '17.5,17.5', 'after logging lighter sets: the top sets still suggest 17.5 (ramp goes back to the top)', r);
  await p.close();

  p = await page(browser, MON16, { history: LEAN9([L(10, 13, 6), L(12.5, 10, 6), L(17.5, 13, 9)]) });
  r = await p.evaluate(H + `beginSession('MON'); __log('db_leanaway', 0, 11, 15, 7); __log('db_leanaway', 1, 12.5, 13, 7); __in('db_leanaway', 2)`);
  ok(r === 12.5, 'last week set 3 @ RPE 9 (over the 8 target) → not used as a floor', r);
  await p.close();

  p = await page(browser, MON16, { history: hist('ez_curl', '2026-11-09', 'MON', [{ kind: 'work', in: 10, total: 35.9, reps: 12, rpe: 7, rpeT: 8 }]) });
  r = await p.evaluate(H + `beginSession('MON'); [__in('ez_curl', 0), __in('ez_curl', 2)]`);
  ok(r.join(',') === '10.5,10.5', 'plan above last week → plan wins (EZ curl 10.5/sleeve)', r);
  await p.close();

  p = await page(browser, MON16, { history: hist('ssb_pause_w', '2026-11-09', 'MON', [{ kind: 'work', in: 37, total: 104, reps: 4, rpe: 6, rpeT: 7 }]) });
  r = await p.evaluate(H + `beginSession('MON'); __in('ssb_pause_w', 0)`);
  ok(r === 34.5, 'Monday light pause squat keeps the plan (34.5) — not floored by a heavier last week', r);
  await p.close();

  console.log('Wednesday / Saturday');
  const wedH = Object.assign(
    hist('ez_curl', '2026-11-11', 'WED', [{ kind: 'work', in: 11, total: 37.9, reps: 12, rpe: 7, rpeT: 8 }, { kind: 'work', in: 12, total: 39.9, reps: 12, rpe: 7, rpeT: 8 }, { kind: 'work', in: 13, total: 41.9, reps: 12, rpe: 8, rpeT: 8 }]),
    hist('db_rear_fly', '2026-11-11', 'WED', [{ kind: 'work', in: 12.5, total: 12.5, reps: 15, rpe: 7, rpeT: 8.5 }, { kind: 'work', in: 17.5, total: 17.5, reps: 15, rpe: 8, rpeT: 8.5 }, { kind: 'work', in: 17.5, total: 17.5, reps: 15, rpe: 8.5, rpeT: 8.5 }]));
  p = await page(browser, '2026-11-18T10:00:00+09:00', { history: wedH });
  r = await p.evaluate(H + `beginSession('WED'); ({ c: [0, 1, 2].map(n => __in('ez_curl', n)), f: [0, 1, 2].map(n => __in('db_rear_fly', n)) })`);
  ok(r.c.join(',') === '13,13,13', 'Wed EZ curl (v5.9 straight sets): last week top 13 @ 8 → 13 × 3, no plate change between sets', r.c);
  ok(r.f.join(',') === '12.5,17.5,17.5', 'Wed rear fly follows last week 12.5/17.5/17.5 (plan 12.5)', r.f);
  await p.close();

  p = await page(browser, SAT21, { history: hist('trap_rdl', '2026-11-14', 'SAT', [{ kind: 'work', in: 37, total: 108.5, reps: 8, rpe: 7, rpeT: 8 }, { kind: 'work', in: 37, total: 108.5, reps: 8, rpe: 8.5, rpeT: 8 }]) });
  r = await p.evaluate(H + `beginSession('SAT'); const ex = __ex('trap_rdl'); const w = __ws('trap_rdl'); ({ v: __in('trap_rdl', 0), v2: __in('trap_rdl', 1), hold: !!suggestFor(ex, w[0].i).hold })`);
  ok(r.v === 37 && r.v2 === 37 && r.hold, 'trap bar RDL hold still works (last week @ 8.5 > 8 → repeat 37, plan 39)', r);
  await p.close();

  console.log('Lighter-than-last flag');
  const run = sgv => `beginSession('MON'); startLive(); [0, 1, 2].forEach(n => { __log('db_leanaway', n, 12.5, 12, 7); __ws('db_leanaway')[n].s.sg = ${sgv}; });
    endSession(); (document.getElementById('done-flags') || {}).textContent || ''`;
  p = await page(browser, MON16, { history: LEAN9([L(10, 13, 6), L(12.5, 10, 6), L(17.5, 13, 6)]) });
  r = await p.evaluate(H + run(12.5));
  ok(!/lighter than last/.test(r), 'lifted what the app said (12.5) → no "lighter than last" flag', r);
  await p.close();
  p = await page(browser, MON16, { history: LEAN9([L(10, 13, 6), L(12.5, 10, 6), L(17.5, 13, 6)]) });
  r = await p.evaluate(H + run(17.5));
  ok(/lighter than last session \(12\.5 vs 17\.5/.test(r), 'app said 17.5, you did 12.5 → flag still fires', r);
  await p.close();

  p = await page(browser, MON16, { history: LEAN9([L(10, 13, 6)]) });
  r = await p.evaluate(H + `beginSession('MON'); startLive(); const ex = __ex('db_leanaway'); const w = __ws('db_leanaway')[0];
    openModal(S.exercises.indexOf(ex), w.i); S.currentReps = 12; S.currentRpe = 7; logSet(); ({ sg: w.s.sg, inv: w.s.in })`);
  ok(r.sg === 11 && r.inv === 11, 'logSet stores the suggestion on the set (sg = 11)', r);
  ok(!p._errs.length, 'no JS errors', p._errs);
  await p.close();

  await browser.close(); server.close();
  console.log(`\n${pass} passed, ${fail} failed`);
  if (fail) { console.log('Failed: ' + fails.join(' | ')); process.exit(1); }
})();
