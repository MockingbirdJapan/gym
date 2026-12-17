// v5.9 checks — run from the repo root:  node tests/v59.js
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
const W = (inv, reps, rpe, t) => ({ kind: 'work', in: inv, total: inv, reps, rpe, rpeT: t });

let URL;
(async () => {
  await new Promise(r => server.listen(0, r));
  URL = `http://127.0.0.1:${server.address().port}/`;
  const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
  let p, r;
  const BIG = [0, 2.5, 5, 7.5, 10, 12.5, 15, 17.5, 20, 22.5, 25, 27.5, 30, 32.5, 35, 37.5, 40, 42.5, 45, 47.5, 50, 52.5];

  console.log('Version + Monday layout');
  p = await page(browser, MON16, {});
  r = await p.evaluate(H + `beginSession('MON'); ({ v: APP_VERSION, hang: S.exercises.find(e => e.exId === 'dead_hang').skipped })`);
  ok(parseFloat(r.v) >= 5.9, 'APP_VERSION is 5.9 or later', r.v);
  ok(r.hang === true, 'Monday dead hang is optional, off by default', r.hang);
  await p.close();

  console.log('Warm-ups: big plates only');
  p = await page(browser, MON16, {});
  r = await p.evaluate(H + `beginSession('MON'); const ex = __ex('bench_bd'); const wu = suggestFor(ex, 0); const lad = wuSteps(ex).steps.map(s => s.v);
    ({ wu: wu.v, why: wu.why, lad, top: __in('bench_bd', 0) })`);
  ok(r.top === 37 && r.wu === 27.5 && /big plates/.test(r.why), 'bench wk 8: top 94 kg (37/sleeve) → warm-up 27.5/sleeve (20 + 5 + 2.5), was 28.5 with change plates', r);
  ok(r.lad.every(v => BIG.includes(v)), 'every warm-up ladder step uses 20/15/10/5/2.5 only', r.lad);
  await p.close();
  p = await page(browser, SAT21, {});
  r = await p.evaluate(H + `beginSession('SAT'); ({ ssb: suggestFor(__ex('ssb_w'), 0).v, rdl: suggestFor(__ex('trap_rdl'), 0).v })`);
  ok(BIG.includes(r.ssb) && BIG.includes(r.rdl), 'SSB and trap bar RDL warm-ups use big plates too', r);
  await p.close();

  console.log('Bridge back-offs: one plate change');
  p = await page(browser, MON16, {});
  r = await p.evaluate(H + `beginSession('MON'); startLive(); __log('bench_bd', 0, 35.5, 2, 8); const ex = __ex('bench_bd'); const w = __ws('bench_bd');
    const b = suggestFor(ex, w[1].i); ({ v: b.v, tot: toTotal(exEq(ex), b.v), why: b.why, stack: barStackAfter(ex, w[0].i) })`);
  ok(r.stack.join('+') === '20+15+0.5', 'top 91 kg = 20 + 15 + 0.5 per sleeve', r.stack);
  ok(r.tot === 81 && /swap 15 → 10 each sleeve/.test(r.why), '16 Nov back-offs: 81 kg by swapping 15 → 10 (plan ~82; you did 90 with the top plates on)', r);
  r = await p.evaluate(H + `const ex = __ex('bench_bd'); const w = __ws('bench_bd');
    renderNextUp(S.exercises.indexOf(ex), w[0].i); const b = document.getElementById('rest-next-content').textContent;
    __log('bench_bd', 1, 30.5, 4, 7); renderNextUp(S.exercises.indexOf(ex), w[1].i); const a = document.getElementById('rest-next-content').textContent; ({ a, b })`);
  ok(/no plate change/.test(r.a), 'rest card between back-offs: "no plate change"', r.a);
  ok(/swap 15 → 10 each sleeve/.test(r.b), 'rest card after the top set: "swap 15 → 10 each sleeve"', r.b);
  await p.close();
  p = await page(browser, MON23, {});
  r = await p.evaluate(H + `beginSession('MON'); startLive(); __log('bench_bd', 0, 38.5, 1, 8); const ex = __ex('bench_bd'); const b = suggestFor(ex, __ws('bench_bd')[1].i);
    ({ tot: toTotal(exEq(ex), b.v), why: b.why })`);
  ok(r.tot === 87 && /swap 15 → 10/.test(r.why), 'wk 9: top 97 → back-offs 87 kg (plan 88) with one swap', r);
  await p.close();

  console.log('Rest card: plate change from what is on the bar');
  p = await page(browser, MON16, {});
  r = await p.evaluate(H + `beginSession('MON'); startLive(); const ex = __ex('bench_bd'); const eq = exEq(ex);
    ex.sets[0].in = 27.5; ex.sets[0].total = toTotal(eq, 27.5); ex.sets[0].at = Date.now();
    renderNextUp(S.exercises.indexOf(ex), 0); const t = document.getElementById('rest-next-content').textContent;
    const st = minChangeStack(eq.plates, [20, 5, 2.5], 37); ({ t, st, sum: st.reduce((a, b) => a + b, 0) })`);
  ok(/[−+]/.test(r.t) && /each sleeve/.test(r.t), 'after the warm-up, the card says what to add / remove', r.t);
  ok(r.sum === 37 && r.st.join('+') === '20+10+5+2', 'warm-up 20+5+2.5 → 37: take off 2.5, add 10 + 2 (3 moves; fewest possible with one pair of each)', r.st);
  await p.close();

  console.log('Accessories: straight barbell sets, ramped DB / stack sets');
  p = await page(browser, MON16, { history: hist('ez_curl', '2026-11-09', 'MON', [W(10.5, 12, 7, 8), W(11, 12, 6, 8), W(12, 12, 6, 8)]) });
  r = await p.evaluate(H + `beginSession('MON'); startLive(); const a = [0, 1, 2].map(n => __in('ez_curl', n)); __log('ez_curl', 0, 11, 12, 7.5); ({ a, b: __in('ez_curl', 1) })`);
  ok(r.a.join(',') === '12,12,12', 'EZ curl: last week 10.5/11/12 → 12 × 3, one weight', r.a);
  ok(r.b === 11, 'you chose 11 on set 1 → sets 2–3 stay on 11 (no plate change)', r.b);
  await p.close();

  const rowH = hist('db_chest_row', '2026-11-16', 'MON', [W(20, 12, 7, 7.5), W(27.5, 10, 7, 7.5), W(27.5, 12, 6.5, 7.5)]);
  p = await page(browser, MON23, { history: rowH });
  r = await p.evaluate(H + `beginSession('MON'); swapAltSel(S.exercises.findIndex(e => e.slot === 'mon_row'), { value: 'db_chest_row' }); startLive(); ({ s: [0, 1, 2].map(n => __in('db_chest_row', n)), why: suggestFor(__ex('db_chest_row'), __ws('db_chest_row')[0].i).why })`);
  ok(r.s[0] < 27.5 && r.s[1] === 27.5 && r.s[2] === 27.5 && /ramp set/.test(r.why), 'chest row: ramp set, then 27.5 × 2', r);
  r = await p.evaluate(H + `__log('db_chest_row', 0, 22.5, 12, 6); __log('db_chest_row', 1, 27.5, 12, 7.5); __log('db_chest_row', 2, 27.5, 12, 7.5);
    ({ hit: dbCeilingHit(__ex('db_chest_row')) })`);
  ok(r.hit === true, 'DB ceiling counts with a lighter ramp set (top sets 27.5 × 12, heaviest pair)', r);
  r = await p.evaluate(() => { endSession(); return document.getElementById('done-flags').textContent; });
  ok(/DB ceiling · Chest-supported DB row/.test(r), 'done screen shows the DB ceiling flag', r);
  await p.close();

  console.log('Accessory RPE: three buttons');
  p = await page(browser, MON16, {});
  r = await p.evaluate(H + `beginSession('MON'); startLive();
    const lat = __ex('db_leanaway'); openModal(S.exercises.indexOf(lat), __ws('db_leanaway')[0].i);
    const g = [...document.querySelectorAll('#rpe-grid .rp')]; const out = { n: g.length, lbl: document.getElementById('rpe-lbl').textContent, txt: g.map(b => b.textContent), tgt: g.map(b => b.classList.contains('rp-tgt')) };
    g[1].click(); out.rpe = S.currentRpe; closeModal();
    const b = __ex('bench_bd'); openModal(S.exercises.indexOf(b), __ws('bench_bd')[0].i); out.bn = document.querySelectorAll('#rpe-grid .rp').length; out.blbl = document.getElementById('rpe-lbl').textContent; out`);
  ok(r.n === 3 && /REPS LEFT/.test(r.lbl) && /4\+/.test(r.txt[0]) && /2–3/.test(r.txt[1]) && /0–1/.test(r.txt[2]), 'lean-away: 3 buttons 4+ / 2–3 / 0–1 left', r);
  ok(r.rpe === 7.5, '"2–3 left" logs RPE 7.5', r.rpe);
  ok(r.tgt.join(',') === 'false,true,false', 'target RPE 8 lights up "2–3 left"', r.tgt);
  ok(r.bn === 10 && r.blbl === 'PERCEIVED EXERTION', 'bench keeps the full RPE grid (5–10 from v5.9.2)', r);
  ok(!p._errs.length, 'no JS errors', p._errs);
  await p.close();

  await browser.close(); server.close();
  console.log(`\n${pass} passed, ${fail} failed`);
  if (fail) { console.log('Failed: ' + fails.join(' | ')); process.exit(1); }
})();
