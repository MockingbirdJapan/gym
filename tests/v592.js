// v5.9.2 checks — run from the repo root:  node tests/v592.js
// Needs Playwright (npm i -D playwright && npx playwright install chromium).
// Optional: CHROME=/path/to/chrome to use an installed browser instead of Playwright's download.
// Covers: RPE 5 on the grid (light caps like the peak-week pause squat ≤ 5.5), sets under RPE 6 never move e1RM,
// the AB-4100 at the warehouse (Thursday Smith incline first, Saturday incline off, Wednesday EZ curl, Monday one-arm row,
// closed-warehouse Thursday without the adjustable bench), and peak-week lean-away suggestions.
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
  if (o.open) await pg.evaluate(() => { SET.whClosed = { from: '', to: '' }; saveSettings(); });
  if (o.closed) await pg.evaluate(() => { SET.whClosed = { from: '2026-12-01', to: '2027-01-31' }; saveSettings(); });
  return pg;
}
const H = `
window.__ex = id => S.exercises.find(e => e.exId === id);
window.__ws = id => { const ex = __ex(id); return ex.sets.map((s, i) => ({ s, i })).filter(x => x.s.kind !== 'wu'); };
window.__in = (id, n) => { const ex = __ex(id); const w = __ws(id)[n || 0]; const g = suggestFor(ex, w.i); return g ? g.v : null; };
`;
const hist = (id, day, session, sets) => ({ [id]: [{ day, session, date: day + "T10:00:00.000Z", sets }] });
const MON30 = '2026-11-30T16:00:00+09:00', THU03 = '2026-12-03T15:00:00+09:00', SAT05 = '2026-12-05T15:00:00+09:00',
  WED02 = '2026-12-02T14:00:00+09:00', MON07 = '2026-12-07T16:00:00+09:00';
const live = `S.exercises.filter(e => !e.skipped).map(e => e.exId)`;
let URL;
(async () => {
  await new Promise(r => server.listen(0, r));
  URL = `http://127.0.0.1:${server.address().port}/`;
  const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
  let p, r;

  console.log('RPE 5 on the grid (Mon 30 Nov, peak week: pause squat ≤ 5.5)');
  p = await page(browser, MON30, {});
  r = await p.evaluate(H + `beginSession('MON'); startLive(); const ex = __ex('ssb_pause_w'); const ei = S.exercises.indexOf(ex); const si = __ws('ssb_pause_w')[0].i;
    openModal(ei, si); const btns = [...document.querySelectorAll('#rpe-grid .rp')];
    const o = { vals: btns.map(b => b.textContent), gold: btns.filter(b => b.classList.contains('rp-tgt')).map(b => b.textContent), badge: setTarget(ex, ex.sets[si]).txt };
    btns[0].click(); o.fb5 = document.getElementById('rpe-warn').className + ' | ' + document.getElementById('rpe-warn').textContent;
    btns[1].click(); o.fb6 = document.getElementById('rpe-warn').className + ' | ' + document.getElementById('rpe-warn').textContent; o`);
  ok(r.vals.join(',') === '5,6,6.5,7,7.5,8,8.5,9,9.5,10', 'grid runs 5–10 (two rows of five)', r.vals);
  ok(r.badge === '≤5.5', 'pause squat target shows ≤ 5.5', r.badge);
  ok(r.gold.join(',') === '5', 'the 5 button is gold (highest button under the cap)', r.gold);
  ok(/ ok \|/.test(r.fb5 + ' ') || /^rpe-warn ok/.test(r.fb5), 'tapping 5 → "On target"', r.fb5);
  ok(/over/.test(r.fb6), 'tapping 6 is still honestly over the 5.5 cap', r.fb6);
  r = await p.evaluate(H + `const t = { hi: 7, lo: null, tol: 0, txt: '≤7' };
    ({ g7: gridGold(t, false), g55: gridGold({ hi: 5.5, lo: null, tol: 0 }, false), rng: gridGold({ hi: 9, lo: 8, tol: 0 }, false), acc: gridGold({ hi: 5.5, lo: null, tol: 0 }, true) })`);
  ok(r.g7 === null && r.g55 === 5 && r.rng === null && r.acc === null, 'only caps between grid values add a gold button (≤ 7, 8–9 ranges, accessories unchanged)', r);
  ok(!p._errs.length, 'no JS errors', p._errs);
  await p.close();

  console.log('Sets under RPE 6 never move e1RM');
  for (const [rpe, moves] of [[5, false], [7, true]]) {
    p = await page(browser, MON30, {});
    r = await p.evaluate(H + `beginSession('MON'); startLive(); const before = e1Cur('bench'); const ex = __ex('bench_bd'); const eq = exEq(ex);
      ex.sets.forEach(s => { if (s.kind !== 'wu' && s.kind !== 'cal') { s.in = 40; s.total = toTotal(eq, 40); s.reps = 3; s.rpe = ${rpe}; s.at = Date.now(); } });
      endSession(); ({ before, after: e1Cur('bench') })`);
    ok(moves ? r.after !== r.before : r.after === r.before, `bench 100 kg × 3 @ ${rpe} → e1RM ${moves ? 'moves' : 'unchanged'}`, r);
    await p.close();
  }

  console.log('Thursday: Smith incline first (warehouse open)');
  p = await page(browser, THU03, { open: true });
  r = await p.evaluate(H + `beginSession('THU'); ({ loc: S.sessLoc, ids: ${live} })`);
  ok(r.loc === 'W' && r.ids[0] === 'smith_incline' && r.ids[1] === 'smith_seated_ohp', 'Smith incline, then Smith seated OHP', r);
  ok(!p._errs.length, 'no JS errors', p._errs);
  await p.close();

  console.log('Thursday at home (warehouse closed): no adjustable-bench exercises');
  p = await page(browser, THU03, { closed: true });
  r = await p.evaluate(H + `beginSession('THU'); ({ loc: S.sessLoc, ids: ${live} })`);
  ok(r.loc === 'H' && r.ids[0] === 'fam_camber_bench' && r.ids[1] === 'landmine_press', 'flat camber press first, then landmine press', r);
  ok(r.ids.includes('db_row_1arm') && !['db_incline_30', 'db_seated_press', 'db_chest_row'].some(i => r.ids.includes(i)), 'one-arm row; no DB incline / seated press / chest-supported row', r.ids);
  await p.close();

  console.log('Saturday / Wednesday / Monday');
  p = await page(browser, SAT05, {});
  r = await p.evaluate(H + `beginSession('SAT'); const ci = S.exercises.find(e => e.slot === 'sat_incline'); ({ ids: ${live}, ci: ci && { skipped: ci.skipped, note: ci.note } })`);
  ok(!r.ids.includes('camber_incline') && r.ci && r.ci.skipped && /optional/.test(r.ci.note), 'Saturday camber incline is optional and off (tap + to add)', r);
  await p.close();
  p = await page(browser, WED02, {});
  r = await p.evaluate(H + `beginSession('WED'); S.exercises.find(e => e.slot === 'wed_curl').exId`);
  ok(r === 'ez_curl', 'Wednesday biceps: EZ curl after the bridge weeks', r);
  await p.close();
  p = await page(browser, MON30, {});
  r = await p.evaluate(H + `beginSession('MON'); S.exercises.find(e => e.slot === 'mon_row').exId`);
  ok(r === 'db_row_1arm', 'Monday row: one-arm DB row on the flat bench', r);
  await p.close();

  console.log('Lean-away next Monday (peak wk 11) after 12.5 / 17.5 × 15 @ 6');
  p = await page(browser, MON07, { history: hist('db_leanaway', '2026-11-30', 'MON',
    [{ kind: 'work', in: 12.5, total: 12.5, reps: 15, rpe: 6, rpeT: 9 }, { kind: 'work', in: 17.5, total: 17.5, reps: 15, rpe: 6, rpeT: 9 }]) });
  r = await p.evaluate(H + `beginSession('MON'); [0, 1].map(n => __in('db_leanaway', n))`);
  ok(r[0] >= 15 && r[1] >= 17.5, 'both sets start at 15 kg or heavier', r);
  ok(!p._errs.length, 'no JS errors', p._errs);
  await p.close();

  await browser.close(); server.close();
  console.log(`\n${pass} passed, ${fail} failed`); if (fail) { console.log('FAILED:\n - ' + fails.join('\n - ')); process.exit(1); }
})().catch(e => { console.error(e); process.exit(1); });
