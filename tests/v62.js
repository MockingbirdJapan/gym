// v6.2 checks — run from the repo root:  node tests/v62.js
// Covers: the Nano / functional-trainer warm-up, the warm-up ladder (tick, skip, adjust, all done), the sore-spot check-in,
// what reaches Notion, that warm-ups never move e1RM / PRs / volume, resuming a v6.1 session, T's profile unchanged.
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const ROOT = path.join(__dirname, '..');
const server = http.createServer((q, r) => { r.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); fs.createReadStream(path.join(ROOT, 'index.html')).pipe(r); });
let pass = 0, fail = 0;
function ok(c, n, i) { if (c) pass++; else fail++; console.log((c ? '  ✓ ' : '  ✗ ') + n + (c || i === undefined ? '' : '  → ' + JSON.stringify(i))); }
const OLD = ['gym_v4_migrated', 'gym_bars_0928', 'gym_dur_seeded', 'gym_fix_b0921', 'gym_fix_v52off', 'gym_fix_v53test', 'gym_fix_v54', 'gym_satfix', 'gym_fix_v56', 'gym_fix_v60', 'gym_fix_v61'];
const row = (day, sets) => ({ date: day + 'T07:00:00.000Z', day, session: 'WED', slot: 'wed_row', tier: 'S2', loc: 'H', eq: 'camber', name: 'Camber-bar row', fam: 'fam_camber_row',
  sets: sets.map(([i, r, p]) => ({ kind: 'work', wu: false, in: i, total: Math.round((i * 2 + 20.2) * 10) / 10, kg: i, reps: r, rpe: p })) });
const PHONE = {
  history: { camber_row_wide: [row('2026-11-11', [[20.5, 10, 8]]), row('2026-11-18', [[20.5, 10, 7], [25, 10, 7.5], [30, 10, 8]]), row('2026-11-25', [[30.5, 10, 7.5], [35, 10, 8]]),
    row('2026-12-02', [[35.5, 8, 8], [35.5, 8, 8], [35.5, 8, 8]]), row('2026-12-16', [[30, 8, 9], [20, 8, 6]])] },
  prs: { camber_row_wide: 91.2, bench_bd: 105 },
  e1: { bench: { cur: 103.1, hist: [{ date: '2026-11-30', v: 110 }, { date: '2026-12-12', v: 105, src: 'test' }, { date: '2026-12-14', v: 103.1 }] },
    ssb: { cur: 137.5, hist: [{ date: '2026-09-27', v: 137.5, src: 'seed' }] },
    ssb_w: { cur: 154.7, hist: [{ date: '2026-11-28', v: 150 }, { date: '2026-12-12', v: 154.7 }] } },
  varlast: { fam_camber_row: 'camber_row_wide' }
};
let URL;
async function page(b, when, o) {
  o = o || {};
  const ctx = await b.newContext({ timezoneId: 'Asia/Tokyo', viewport: { width: 390, height: 844 } }); const pg = await ctx.newPage();
  await pg.clock.setFixedTime(new Date(when)); pg._errs = []; pg.on('pageerror', e => pg._errs.push(e.message));
  await pg.route('**/notion-proxy**', r => r.fulfill({ status: 503, body: '{}' }));
  await pg.goto(URL);
  await pg.evaluate(a => { localStorage.clear(); a.keys.forEach(k => localStorage.setItem(k, '1')); localStorage.setItem('gym_profile', a.o.profile || 'V');
    localStorage.setItem('gym_key', 'x'); localStorage.setItem('gym_db', 'x');
    const d = a.o.data || {}; localStorage.setItem('gym_history', JSON.stringify(d.history || {})); localStorage.setItem('gym_prs', JSON.stringify(d.prs || {}));
    if (d.e1) localStorage.setItem('gym_e1', JSON.stringify(d.e1)); if (d.varlast) localStorage.setItem('gym_varlast', JSON.stringify(d.varlast));
    if (a.o.active) localStorage.setItem('gym_active', JSON.stringify(a.o.active)); }, { keys: OLD, o });
  await pg.evaluate(() => localStorage.setItem('gym_settings', JSON.stringify({ nano: 'installed', whClosed: { from: '2026-12-01', to: '2027-01-31' } })));
  await pg.reload(); await pg.waitForTimeout(250);
  await pg.evaluate(() => { window.__ex = id => S.exercises.find(e => e.exId === id); window.__open = id => { const ex = __ex(id); const i = ex.sets.findIndex(s => s.kind !== 'wu' && s.in == null); openModal(S.exercises.indexOf(ex), i); return i; };
    window.__log = (kg, r, p) => { S.currentKg = kg; S.currentReps = r; S.currentRpe = p; logSet(); closeModal(); }; window.__ids = k => { beginSession(k); const a = S.exercises.filter(e => !e.skipped).map(e => e.exId); S.ended = true; S.day = null; return a; }; });
  return pg;
}


const MON = '2026-12-21T10:00:00+09:00', SAT = '2026-12-26T10:00:00+09:00', FEB = '2027-02-04T10:00:00+09:00';
const E1 = { bench: { cur: 103.1, hist: [{ date: '2026-12-15', v: 103.1 }] }, ssb_w: { cur: 145, hist: [{ date: '2026-12-12', v: 145, src: 'test' }] } };
const D = { e1: E1, prs: { bench_bd: 105 } };
const tick = (p, n) => p.click(`#nw-body .nw-row:nth-child(${n}) .nw-tick`);
const lad = (p, n) => p.click(`#modal-ladder .wl-row:nth-child(${n + 1}) .nw-tick`); // row 1 = the help line
const txt = (p, s) => p.evaluate(x => document.querySelector(x).textContent, s);
const notes = p => p.evaluate(() => { endSession(); return buildNotionPayload().properties.Notes.rich_text.map(x => x.text.content).join(''); });
(async () => {
  await new Promise(r => server.listen(0, r)); URL = `http://127.0.0.1:${server.address().port}/`;
  const b = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {}); let p, r;

  console.log('Nano warm-up');
  p = await page(b, MON, { data: D });
  await p.evaluate(() => beginSession('MON'));
  r = await txt(p, '#session-body');
  ok(/WARM-UP/.test(r) && !/KICKR|BANDS|CYCLE/.test(r), 'one WARM-UP button; KICKR SPIN and BANDS gone');
  await p.click('.nw-main');
  ok(await p.evaluate(() => !S.previewing && !!S.sessionStart && !!S.warmupStart), 'opening it starts the session and its clock');
  r = await txt(p, '#screen-nwarm');
  ok(/NANO → HIP · D-HANDLE · STANDARD/.test(r) && /10 each side/.test(r) && /12 each side/.test(r) && /8 each side/.test(r) && /Reaching press/.test(r) && !/Pallof/.test(r), 'Monday: four moves with reps, reaching press');
  ok(/12 more on the left/.test(r) && await p.evaluate(() => nwExtra()), 'extra left set on by default');
  ok(/ALL 4 DONE/.test(r), 'nothing ticked → ALL 4 DONE');
  await p.evaluate(() => { nwAdj('er', -1); nwAdj('row', 1); nwAdj('press', 1); nwAdj('press', -1); });
  r = await p.evaluate(() => NWARM.map(m => nwKg(m)));
  ok(r[0] === 11 && r[1] === 3.5 && r[3] === 5, 'kg: 1 kg steps from 10, never under the Nano minimum of 3.5', r);
  await tick(p, 1); await tick(p, 2); await tick(p, 4);
  ok(/3 OF 4/.test(await txt(p, '#nw-done')), 'button counts the ticks');
  await p.clock.setFixedTime(new Date(new Date(MON).getTime() + 340000)); await p.click('#nw-done');
  r = await p.evaluate(() => [S.warmupElapsed, S.warmupDismissed, S.nw]);
  ok(r[0] === 340 && r[1] && r[2].row && !r[2].raise, 'finish keeps the time and the ticks', r);
  await p.click('.warmup-strip-lbl'); await p.clock.setFixedTime(new Date(new Date(MON).getTime() + 400000)); await tick(p, 3); await p.click('#nw-done');
  ok(await p.evaluate(() => S.warmupElapsed === 400 && S.nw.raise), 'tapping the finished strip reopens it, clock carries on');
  r = await p.evaluate(() => JSON.parse(localStorage.getItem('gym_active')).nw);
  ok(r && r.row && r.raise, 'ticks survive iOS closing the app', r);

  console.log('Warm-up ladder');
  await p.evaluate(() => openModal(0, 0));
  r = await p.evaluate(() => ({ rows: [...document.querySelectorAll('.wl-row')].map(x => x.querySelector('.wl-w').textContent), kg: document.getElementById('wt-section').style.display, log: document.getElementById('modal-log').textContent }));
  ok(r.rows.length === 4 && /Empty bar× 8/.test(r.rows[0]) && r.rows.every(x => /× \d/.test(x)) && r.kg === 'none' && /ALL 4 DONE/.test(r.log), 'every step shows weight × reps', r);
  const want = await p.evaluate(() => wuSteps(S.exercises[0]).steps.map(x => x.v));
  await lad(p, 1); await lad(p, 2); await lad(p, 4);
  await p.click('#modal-ladder .wl-row:nth-child(5) .wl-kg button:nth-child(2)');
  await p.click('#modal-log');
  r = await p.evaluate(() => ({ s: S.exercises[0].sets[0], rest: document.getElementById('screen-rest').classList.contains('active') }));
  ok(r.s.in === want[3] + 2.5 && r.s.total === 20 + 2 * r.s.in && r.s.ladder.map(x => x.ok).join() === 'true,true,false,true' && r.rest, 'saves ticks, skipped step and the changed weight, then the → S1 timer', r.s);
  await p.evaluate(() => skipRest());
  ok(/3\/4/.test(await txt(p, '#excard-0 .sets-row')), 'WU square shows 3/4');
  const e0 = await p.evaluate(() => [e1Cur('bench'), S.prs.bench_bd]);
  await p.evaluate(() => { S.modal = { ei: 0, si: 1 }; S.currentKg = 32.5; S.currentReps = 3; S.currentRpe = 6.5; logSet(); skipRest(); });
  r = await p.evaluate(() => sessionStats());
  ok(r.vol === 255 && r.sets === 1, 'warm-ups add nothing to volume or set count', r);
  await p.evaluate(() => { endSession(); setCheckin('enjoy', 4); toggleSore('L shoulder'); toggleSore('hip'); toggleSore('hip'); });
  r = await p.evaluate(() => buildNotionPayload().properties.Notes.rich_text.map(x => x.text.content).join(''));
  ok(/Warmup: NANO WARM-UP 0?6:40 · 4\/4 moves · squat-to-row 11 kg · external rotation 3\.5 kg \(\+1 left\)/.test(r), 'Notion: warm-up time, moves, kg', r);
  ok(/WU bar×8, \d.*×3 skipped, .*×1 \/sleeve/.test(r), 'Notion: ladder with the skipped step', r);
  ok(/\nSore: L shoulder\n/.test(r), 'Notion: sore spot (tap twice = off)', r);
  r = await p.evaluate(() => [S.history.bench_bd[S.history.bench_bd.length - 1].sets[0].ladder.length, e1Cur('bench'), S.prs.bench_bd]);
  ok(r[0] === 4 && r[1] === e0[0] && r[2] === e0[1], 'ladder kept in history; e1RM and PR untouched', r);
  ok(!p._errs.length, 'no errors', p._errs); await p.close();

  console.log('Shortcuts and skips');
  p = await page(b, MON, { data: D });
  await p.evaluate(() => beginSession('MON')); await p.click('.nw-skip');
  ok(/WARM-UP SKIPPED/.test(await txt(p, '#session-body')) && await p.evaluate(() => !!S.sessionStart), 'skip it today');
  await p.click('.warmup-strip-lbl'); ok(await p.evaluate(() => !S.warmupDismissed && !S.warmupType), 'undo the skip'); await p.click('.nw-skip');
  await p.evaluate(() => openModal(0, 0)); await p.click('#modal-log');
  ok(await p.evaluate(() => S.exercises[0].sets[0].ladder.every(x => x.ok)), 'ladder: one tap marks every step done');
  await p.evaluate(() => { skipRest(); S.modal = { ei: 0, si: 1 }; S.currentKg = 30; S.currentReps = 3; S.currentRpe = 6; logSet(); skipRest(); });
  ok(/Warmup: skipped\n/.test(await notes(p)), 'Notion says the warm-up was skipped'); await p.close();
  p = await page(b, MON, { data: D });
  await p.evaluate(() => { beginSession('MON'); openModal(0, 0); }); await lad(p, 1);
  ok(await p.evaluate(() => !S.previewing && document.getElementById('screen-modal').classList.contains('active')), 'first tick from the preview starts the session and stays in the window');
  await p.evaluate(() => { closeModal(); openNWarm(); }); await p.click('#nw-done');
  ok(await p.evaluate(() => nwMoves().every(m => S.nw[m.id])), 'warm-up: one tap marks all four done'); ok(!p._errs.length, 'no errors', p._errs); await p.close();

  console.log('Other days, warehouse, resume, T');
  p = await page(b, SAT, { data: D }); await p.evaluate(() => { beginSession('SAT'); openNWarm(); });
  r = await txt(p, '#nw-body'); ok(/Pallof press/.test(r) && !/Reaching press/.test(r), 'Saturday: Pallof press instead of the reaching press');
  await p.evaluate(() => nwSave('extraL', false)); await p.reload(); ok(await p.evaluate(() => !nwExtra()), 'extra left set can be turned off and stays off'); await p.close();
  p = await page(b, FEB, { data: D }); await p.evaluate(() => { beginSession('THU', { loc: 'W' }); openNWarm(); });
  r = await txt(p, '#screen-nwarm'); ok(/FUNCTIONAL TRAINER → HIP/.test(r) && !/3\.5 kg/.test(r), 'warehouse: same moves on the functional trainer, 5 kg stack steps', r);
  await p.evaluate(() => nwAdj('er', 1)); ok(await p.evaluate(() => { const m = NWARM[1]; const w = nwKg(m); S.sessLoc = 'H'; return w === 10 && nwKg(m) === 3.5; }), 'warehouse and Nano weights kept apart'); ok(!p._errs.length, 'no errors', p._errs); await p.close();
  p = await page(b, MON, { data: D });
  await p.evaluate(() => { beginSession('MON'); startLive(); S.warmupType = 'BANDS'; S.warmupStart = Date.now(); saveActive(); const a = JSON.parse(localStorage.getItem('gym_active')); delete a.nw; localStorage.setItem('gym_active', JSON.stringify(a)); });
  await p.reload(); await p.waitForTimeout(200); await p.click('#confirm-ok'); await p.click('.nw-main');
  ok(/WARM-UP/.test(await txt(p, '#screen-nwarm')) && !p._errs.length, 'a session started in v6.1 resumes', p._errs); await p.close();
  p = await page(b, MON, { data: D });
  r = await p.evaluate(() => { const o = {}; ['MON', 'WED', 'NANO', 'SAT', 'TEST'].forEach(k => { beginSession(k); startLive(); S.exercises.forEach((e, i) => { if (e.hasWU && !e.skipped) { openModal(i, 0); const l = ladderOf(e, e.sets[0]); if (l) { o[k + ':' + e.exId] = l.map(x => x.v + 'x' + x.r).join(); l.forEach((x, n) => { ladderAdj(n, 1); ladderAdj(n, -1); }); logSet(); } } }); S.ended = true; S.day = null; }); return o; });
  ok(['MON:bench_bd', 'MON:ssb_pause_w', 'SAT:ssb_w', 'SAT:bench_bd_pause', 'TEST:bench_bd'].every(k => r[k]) && !p._errs.length, 'ladders open, adjust and save on Monday, Saturday and the bench test', [r, p._errs]);
  r = await p.evaluate(() => { beginSession('WED'); const i = S.exercises.findIndex(e => e.hasWU); openModal(i, 0); return [ladderOf(S.exercises[i], S.exercises[i].sets[0]), document.getElementById('wt-section').style.display, document.getElementById('modal-ladder').style.display]; });
  ok(r[0] === null && r[1] === 'block' && r[2] === 'none', 'a lift with no history yet keeps the single-weight window', r); await p.close();
  p = await page(b, MON, { profile: 'T' }); r = await p.evaluate(() => { const k = Object.keys(TEMPLATES_T)[0]; beginSession(k); renderSession(); return document.getElementById('session-body').textContent; });
  ok(/ウォームアップ/.test(r) && /バンド/.test(r) && !/WARM-UP/.test(r) && !p._errs.length, "T's warm-up unchanged", p._errs); await p.close();
  ok(/APP_VERSION='6\.[2-9]'/.test(fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8')), 'version 6.2 or later');
  await b.close(); server.close(); console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})();
