// v6.4 checks — run from the repo root:  node tests/v64.js
// Covers: BD squats (picks, first weights, Monday default from 4 Jan, OTHER BAR?), the 21 Dec repair, no dumbbells at home,
// the optional backward walk, the Tuesday restart card for both profiles, T's Nano week (rounds, one tap, rest, progression, Notion).
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const ROOT = path.join(__dirname, '..');
const server = http.createServer((q, r) => { r.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); fs.createReadStream(path.join(ROOT, 'index.html')).pipe(r); });
let pass = 0, fail = 0;
function ok(c, n, i) { if (c) pass++; else fail++; console.log((c ? '  ✓ ' : '  ✗ ') + n + (c || i === undefined ? '' : '  → ' + JSON.stringify(i))); }
const OLD = ['gym_v4_migrated', 'gym_bars_0928', 'gym_dur_seeded', 'gym_fix_b0921', 'gym_fix_v52off', 'gym_fix_v53test', 'gym_fix_v54', 'gym_satfix', 'gym_fix_v56', 'gym_fix_v60', 'gym_fix_v61', 'gym_fix_v63'];
let URL;
async function page(b, when, o) {
  o = o || {};
  const ctx = await b.newContext({ timezoneId: 'Asia/Tokyo', viewport: { width: 390, height: 844 } }); const pg = await ctx.newPage();
  await pg.clock.setFixedTime(new Date(when)); pg._errs = []; pg.on('pageerror', e => pg._errs.push(e.message));
  await pg.route('**/notion-proxy**', r => r.fulfill({ status: 503, body: '{}' }));
  await pg.goto(URL);
  await pg.evaluate(a => { localStorage.clear(); a.keys.forEach(k => localStorage.setItem(k, '1')); localStorage.setItem('gym_profile', a.o.profile || 'V');
    localStorage.setItem('gym_key', 'x'); localStorage.setItem('gym_db', 'x'); const d = a.o.data || {}, P = a.o.profile === 'T' ? 'gym_T_' : 'gym_';
    localStorage.setItem(P + 'history', JSON.stringify(d.history || {})); localStorage.setItem(P + 'prs', JSON.stringify(d.prs || {}));
    if (d.e1) localStorage.setItem('gym_e1', JSON.stringify(d.e1)); Object.entries(a.o.ls || {}).forEach(([k, v]) => localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v)));
    localStorage.setItem('gym_settings', JSON.stringify({ nano: 'installed', v52db: true, nanoHoles: { hip: '12' }, whClosed: { from: '2026-12-01', to: '2027-01-31' } })); }, { keys: OLD, o });
  await pg.reload(); await pg.waitForTimeout(250);
  await pg.evaluate(() => { window.__i = id => S.exercises.findIndex(e => e.exId === id); window.__ex = id => S.exercises[__i(id)];
    window.__tap = id => { const e = __ex(id); tTap(__i(id), tCount(e)); const r = document.getElementById('screen-rest').classList.contains('active'); if (r) skipRest(); return r; }; });
  return pg;
}
const day = (d, h) => `${d}T${h || '12'}:00:00+09:00`;
const E1 = { bench: { cur: 105, hist: [{ date: '2026-12-12', v: 105, src: 'test' }] }, ssb_w: { cur: 145, hist: [{ date: '2026-12-12', v: 145, src: 'test' }] }, ssb: { cur: 137.5, hist: [{ date: '2026-09-27', v: 137.5, src: 'seed' }] } };
const st = (i, t, r, p, k) => ({ kind: k || 'work', wu: k === 'wu', in: i, total: t, kg: i, reps: r, rpe: p, eq: 'ssb' });
const HIST = { ssb_pause_w: [
  { date: '2026-12-07T05:00:00.000Z', day: '2026-12-07', session: 'MON', eq: 'ssb', name: 'SSB pause', sets: [st(35, 100, 3, 6)] },
  { date: '2026-12-21T02:00:00.000Z', day: '2026-12-21', session: 'MON', eq: 'ssb', name: 'SSB pause', sets: [st(30, 90, null, null, 'wu'), st(35.5, 101, 4, 5), st(35.5, 101, 4, 5)] }] };
(async () => {
  await new Promise(r => server.listen(0, r)); URL = `http://127.0.0.1:${server.address().port}/`;
  const b = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {}); let p, r;

  console.log('21 Dec repair');
  p = await page(b, day('2026-12-21'), { data: { history: HIST, prs: { ssb_pause_w: 101, bench_bd: 105 }, e1: E1 } });
  r = await p.evaluate(() => ({ s: S.history.ssb_pause_w, bd: S.history.bd_pause_w, pr: S.prs, e1: S.e1.ssb_w.cur, bk: lsJSON('gym_fix_v64', {}) }));
  ok(r.s.length === 1 && r.s[0].day === '2026-12-07', 'only 21 Dec leaves the SSB history', r.s);
  ok(r.bd.length === 1 && r.bd[0].eq === 'bd' && r.bd[0].sets.map(x => x.total).join() === '80,91,91', '21 Dec is BD pause squat: 80 warm-up, 91, 91 kg', r.bd);
  ok(r.pr.ssb_pause_w === 100 && r.pr.bd_pause_w === 91 && r.pr.bench_bd === 105, 'bests rebuilt, others untouched', r.pr);
  ok(r.e1 === 145 && r.bk.moved.length === 1 && r.bk.prs.ssb_pause_w === 101, 'SSB max untouched; the original is kept');
  await p.reload(); await p.waitForTimeout(200);
  ok(await p.evaluate(() => S.history.bd_pause_w.length === 1 && S.history.bd_pause_w[0].sets[1].total === 91), 'runs once');
  p = await page(b, day('2026-12-21'), { data: { history: {}, e1: E1 } }); ok(!p._errs.length && await p.evaluate(() => !S.history.bd_pause_w), 'no 21 Dec entry: nothing invented');

  console.log('BD squats');
  r = await p.evaluate(() => { beginSession('MON'); const e = S.exercises.find(x => x.slot === 'mon_squat'); return { d: e.exId, p: e.picks.filter(pickVisible) }; });
  ok(r.d === 'ssb_pause_w' && ['bd_pause_w', 'bd_tempo_w', 'bd_1q_w', 'bd_light_w', 'ssb_1q_w'].every(x => r.p.includes(x)), 'Monday offers pause, tempo, 1¼ and light on the BD bar', r);
  r = await p.evaluate(() => { const i = S.exercises.findIndex(x => x.slot === 'mon_squat'); const o = {}; ['bd_pause_w', 'bd_tempo_w', 'bd_1q_w', 'bd_light_w'].forEach(id => { swapAltSel(i, { value: id }); const e = S.exercises[i]; const sg = suggestFor(e, 1); o[id] = [e.eqKey, e.hasWU, e.lift, sg && toTotal(exEq(e), sg.v), barAlts(e).join()]; }); return o; });
  ok(Object.values(r).every(x => x[0] === 'bd' && x[1] && !x[2] && x[3] > 40 && x[3] < 115), 'BD bar, warm-up set, never an SSB max, a sensible first weight', r);
  ok(r.bd_pause_w[4] === 'ssb_pause_w' && r.bd_light_w[4] === 'ssb_light_w', 'OTHER BAR? goes to the same squat on the SSB');
  r = await p.evaluate(() => { S.ended = true; S.day = null; beginSession('SAT'); const i = S.exercises.findIndex(x => x.slot === 'sat_squat'); const d = S.exercises[i].exId; swapAltSel(i, { value: 'bd_squat_w' }); document.getElementById('confirm-ok').click(); const e = S.exercises[i]; const t = e.sets.findIndex(s => s.kind === 'top'); const sg = suggestFor(e, t); return { d, id: e.exId, lift: e.lift, v: sg && toTotal(exEq(e), sg.v), why: sg && sg.why, p: e.picks }; });
  ok(r.d === 'ssb_w' && r.id === 'bd_squat_w' && !r.lift && r.v > 85 && r.v < 120 && /88% of your SSB/.test(r.why) && r.p.includes('bd_squat'), 'Saturday: SSB default, BD wedge and flat available, first top set from the SSB max', r);
  p = await page(b, day('2027-01-04'), { data: { history: HIST, e1: E1 } });
  r = await p.evaluate(() => { const o = {}; beginSession('MON'); o.m = S.exercises.find(x => x.slot === 'mon_squat'); o.sg = suggestFor(o.m, 1); o.m = o.m.exId; S.ended = true; S.day = null; beginSession('SAT'); o.s = S.exercises.find(x => x.slot === 'sat_squat').exId; o.dec = slotDefault(TEMPLATES_NANO.MON.slots[1], weekInfo('2026-12-28')); return o; });
  ok(r.m === 'bd_pause_w' && r.s === 'ssb_w' && r.dec === 'ssb_pause_w', 'from 4 Jan: BD pause on Monday, SSB on Saturday', r);
  ok(r.sg && r.sg.v >= 35.5 && r.sg.v < 40, 'and it starts from the 91 kg sets', r.sg);
  ok(await p.evaluate(() => ['bd_pause_w', 'bd_tempo_w', 'bd_1q_w', 'bd_light_w', 'bd_squat_w', 'bd_squat'].every(k => muscleOf(k) === 'Squat')), 'counted as squat sets in the week');
  p = await page(b, day('2027-02-08'), { data: { history: { bd_pause_w: [{ date: '2027-02-08T03:00:00Z', day: '2027-02-08', session: 'MON', name: 'BD pause', sets: [st(40, 100, 4, 9)] }] }, e1: E1 } });
  ok(await p.evaluate(() => mondayHeavy('2027-02-08').length === 1), 'a hard BD squat still protects the Tuesday ride');

  console.log('Dumbbells and the backward walk');
  p = await page(b, day('2026-12-24'), { data: { e1: E1 } });
  r = await p.evaluate(() => { const o = []; ['MON', 'WED', 'NANO', 'SAT'].forEach(k => { beginSession(k); S.exercises.forEach(e => { [e.exId].concat(e.picks.filter(pickVisible)).forEach(i => { if (EX[i].loc === 'H' && /^hexdb/.test(EX[i].eq)) o.push(k + ':' + i); }); }); S.ended = true; S.day = null; }); return { o, home: SET.dbHome.length }; });
  ok(r.home === 0 && !r.o.length, 'no dumbbell exercise offered on any home day', r);
  r = await p.evaluate(() => { renderSettings(); return document.getElementById('settings-body').textContent; }); ok(/Hex DB pairs/.test(r) && /GYM v6/.test(r) && !p._errs.length, 'Settings opens with no pairs at home');
  r = await p.evaluate(() => { SET.dbHome = [10, 20]; const v = pickVisible('db_lateral'); SET.dbHome = []; return [v, pickVisible('db_lateral')]; }); ok(r[0] && !r[1], 'moving a pair home in Settings brings them back');
  r = await p.evaluate(() => { beginSession('NANO'); const i = __i('nfam_walk'), e = S.exercises[i]; const off = e.skipped; toggleSkip(i); startLive(); openModal(i, 0); const m = document.getElementById('modal-var').textContent; const sg = S.modal.sg.v; S.currentKg = 10; S.currentReps = 30; S.currentRpe = 6; logSet(); closeModal(); return { off, m, sg, d: dialFor(e, 1), t: e.sets[0].reps + e.sets[0].unit, next: suggestFor(e, 1).v, last: i === S.exercises.length - 1 }; });
  ok(r.off && r.last && r.sg === 10 && r.next === 10 && !/NANO MODE/.test(r.m) && /SLED 10/.test(r.d) && r.t === '30sec', 'backward walk: last on Thursday, off by default, sled mode, 10 kg, seconds', r);
  ok(!p._errs.length, 'no errors', p._errs);

  console.log('Tuesday card (V)');
  p = await page(b, day('2026-12-22'), { data: { e1: E1 } });
  r = await p.evaluate(() => document.querySelector('.dc-ride').textContent);
  ok(/EASY RIDE/.test(r) && /30 min/.test(r) && /107–127 W/.test(r) && /58–68 W/.test(r) && /you 0\/5 · T 0\/5/.test(r) && !/WEEK/.test(r), '22 Dec: 30 min easy, both sets of watts, both counts', r);
  await p.evaluate(() => { toggleRideDone('2026-12-22'); toggleTueT('2026-12-22'); });
  r = await p.evaluate(() => [document.querySelector('.dc-ride').textContent, localStorage.getItem('gym_T_ride_done')]);
  ok(/you 1\/5 · T 1\/5/.test(r[0]) && /2026-12-22/.test(r[1]), 'both ticks work from V\'s phone', r);
  await p.evaluate(() => toggleTueT('2026-12-22')); ok(await p.evaluate(() => tueCount('T') === 0 && tueCount('V') === 1), 'and T\'s can be undone');
  r = await p.evaluate(() => ['2026-12-29', '2027-01-05', '2027-01-12', '2027-01-19', '2027-01-26', '2027-02-02'].map(d => tueInfo(d).tx.name).join());
  ok(r === 'EASY RIDE,STEADY 3×5,STEADY 3×8,STEADY 3×8,ANY ROUTE,RAMP TEST', 'the seven weeks', r);
  ok(await p.evaluate(() => !tueInfo('2027-02-09').tx && !tueInfo('2026-12-15').tx), 'before and after: the usual rotation');
  const four = { '2026-12-22': 1, '2026-12-30': 1, '2027-01-05': 1, '2027-01-19': 1 };
  p = await page(b, day('2027-01-19'), { ls: { gym_T_ride_done: four }, data: { e1: E1 } });
  r = await p.evaluate(() => document.querySelector('.dc-ride').textContent); ok(/T 4\/5/.test(r) && /14-day Zwift trial on 26 Jan/.test(r), '4 of 5 (a Wednesday make-up counts): time for her own Zwift', r);

  console.log("T's week");
  p = await page(b, day('2026-12-28'), { profile: 'T' });
  r = await p.evaluate(() => ({ k: templatesFor(weekInfo(localISO())), h: document.getElementById('day-cards').textContent, w: document.getElementById('prog-wrap').textContent, s: weekInfo('2026-12-28') }));
  ok(r.k.join() === 'T_FULL,T_UPPER,T_LEGS' && /おまけ/.test(r.h) && /今週 0 \/ 3/.test(r.w) && !r.s.deload, 'three sessions, Thursday is a bonus, no light week for her', r);
  ok(!/[A-Za-z]{4,}/.test(r.h.replace(/Zwift/g, '')), 'home is in Japanese', r.h);
  const sets = await p.evaluate(() => { const o = {}; ['T_FULL', 'T_UPPER', 'T_LEGS'].forEach(k => { beginSession(k); o[k] = S.exercises.map(e => [e.exId, e.sets.length, EX[e.exId].nano ? EX[e.exId].su.a : e.eqKey]); S.day = null; }); return o; });
  ok(['T_FULL', 'T_UPPER', 'T_LEGS'].map(k => sets[k].reduce((a, x) => a + x[1], 0)).join() === '12,8,12', 'two rounds of everything until 17 Jan', sets);
  ok(sets.T_FULL.every(x => ['hip', 'bd'].includes(x[2])) && sets.T_LEGS.every(x => ['low', 'none'].includes(x[2])) && sets.T_UPPER.map(x => x[2]).join() === 'hip,none,high,high', 'one Nano height on Monday and Friday, hip then high on Thursday');
  ok(!Object.values(sets).flat().some(x => /hexdb/.test(x[2])), 'no dumbbells');

  await p.evaluate(() => { startSession('T_FULL'); });
  r = await p.evaluate(() => document.getElementById('session-body').textContent);
  ok(/腰の高さ/.test(r) && /穴 12/.test(r) && /スタンダード 8 kg/.test(r) && /インバースチェーン 8 −3 kg/.test(r) && /バーだけ（20 kg）/.test(r), 'position, hole, and what to set, with the inverse amount', r.slice(0, 300));
  r = await p.evaluate(() => { const a = __tap('t_sqrow'); const nx = tNext().ex.exId; const c = __tap('t_lunge'); const n2 = tNext(); return { a, nx, c, n2: n2.ex.exId + n2.si, live: !S.previewing, s: __ex('t_sqrow').sets[0] }; });
  ok(!r.a && r.nx === 't_lunge' && r.c && r.n2 === 't_sqrow1' && r.live && r.s.in === 8 && r.s.reps === 10, 'one tap logs the set; partner next with no rest; rest after the pair', r);
  r = await p.evaluate(() => { tTap(__i('t_sqrow'), 1); tTap(__i('t_lunge'), 1); const o = { t: S.restTotal, x: document.getElementById('rest-next-content').textContent, l: document.getElementById('screen-rest').textContent }; skipRest(); return o; });
  ok(r.t === 60 && /片手プレス/.test(r.x) && /4 kg/.test(r.x) && !/NEXT|remaining|skip rest|logged/.test(r.l), '60 s rest, next exercise and weight, in Japanese', r);
  r = await p.evaluate(() => { const i = __i('t_press'); tAdj(i, 1); const v = tKg(S.exercises[i], 0); __tap('t_press'); __tap('t_rdl'); return { v, s: S.exercises[i].sets[0].in, nx: tKg(S.exercises[i], 1), rdl: __ex('t_rdl').sets[0].total }; });
  ok(r.v === 4.5 && r.s === 4.5 && r.nx === 4.5 && r.rdl === 20, '＋ changes this and later rounds; the empty bar logs as 20 kg', r);
  r = await p.evaluate(() => { const i = __i('t_press'); tTap(i, 0); const open = document.getElementById('screen-modal').classList.contains('active'); S.currentReps = 9; logSet(); const e = S.exercises[i].sets[0].reps; tTap(i, 0); tUndo(); return { open, e, u: S.exercises[i].sets[0].in, n: tNext().ex.exId + tNext().si }; });
  ok(r.open && r.e === 9 && r.u === null && r.n === 't_press0', 'a done set can be corrected or taken back', r);
  r = await p.evaluate(() => { __tap('t_press'); __tap('t_press'); __tap('t_rdl'); const i = __i('t_row'); __tap('t_row'); const inv = Object.assign({}, S.exercises[i].sets[0]); tMode(i); __tap('t_row'); const std = S.exercises[i].sets[1]; toggleSkip(__i('t_pallof')); fbRir(i, 2.5); return { inv, std, end: !tNext(), b: document.getElementById('t-end').textContent }; });
  ok(r.inv.v === 't_row_v~inv' && r.inv.plus === -3 && r.std.v === 't_row_v' && r.std.plus === undefined && r.end && /おつかれさま/.test(r.b), 'inverse or standard set by set; skipping works; the end button lights up', r);
  r = await p.evaluate(() => { confirmEnd(); const q = document.getElementById('confirm-msg').textContent; document.getElementById('confirm-ok').click(); const n = buildNotionPayloadSimple(); return { q, d: S.sessionDates, t: n.properties.Type.select.name, x: n.properties.Notes.rich_text[0].text.content, f: S.lastSummary.flags, h: Object.keys(S.history), txt: document.getElementById('screen-done').textContent }; });
  ok(/終わりますか/.test(r.q) && r.d['2026-12-28'].join() === 'T_FULL' && r.t === 'NANO FULL' && /片手ロウ: 8−3kg×10/.test(r.x) && /20kg×12/.test(r.x), 'saved; Notion gets the second weight and the bar total', r);
  ok(r.h.includes('t_row_v~inv') && r.h.includes('t_row_v') && !r.f.some(f => /[a-z]{4,}/.test(f.t)), 'inverse and standard keep separate histories', [r.h, r.f]);
  await p.evaluate(() => { S.day = null; goHome(); }); ok(/今週 1 \/ 3/.test(await p.evaluate(() => document.getElementById('prog-wrap').textContent)), 'the week counter moves');
  ok(!p._errs.length, 'no errors', p._errs);

  console.log('Progress and rounds');
  const H = (d, sets) => [{ date: d + 'T03:00:00.000Z', day: d, session: 'T_FULL', sets: sets.map(([i, r, q]) => ({ kind: 'work', in: i, total: i, kg: i, reps: r, rpe: q == null ? null : q })) }];
  p = await page(b, day('2027-01-04'), { profile: 'T', data: { history: { t_sqrow: H('2026-12-28', [[8, 12], [8, 12, 7.5]]), t_lunge: H('2026-12-28', [[5, 8], [5, 8, 7.5]]), t_press: H('2026-12-28', [[4, 10], [4, 10, 9.5]]), t_rdl: H('2026-12-28', [[0, 15], [0, 15]]) } } });
  r = await p.evaluate(() => { beginSession('T_FULL'); const f = id => { const e = __ex(id); return [tKg(e, 0), suggestedReps(e, 0)].join('×'); }; return ['t_sqrow', 't_lunge', 't_press', 't_rdl', 't_row'].map(f); });
  ok(r.join() === '8.5×10,5×9,4×10,1×12,8×10', 'top of the range → next step; else +1 rep; "tough" holds; bar +1 per side', r);
  p = await page(b, day('2027-01-18'), { profile: 'T' });
  r = await p.evaluate(() => ['T_FULL', 'T_UPPER', 'T_LEGS'].map(k => { beginSession(k); const n = S.exercises.reduce((a, e) => a + e.sets.length, 0); S.day = null; return n; }).join());
  ok(r === '18,8,14', 'three rounds from 18 Jan: all of Monday, Friday\'s first pair', r);
  r = await p.evaluate(() => { beginSession('T_FULL'); const e = __ex('t_sqrow'); return [0, 1, 2].map(i => tKg(e, i)).join(); }); ok(r === '8,8,8', 'the same weight every round', r);
  p = await page(b, day('2026-12-29'), { profile: 'T' });
  r = await p.evaluate(() => { document.querySelector('.t-ridebtn').click(); return [document.querySelector('.t-ride').textContent, document.getElementById('prog-wrap').textContent]; });
  ok(/35〜40分/.test(r[0]) && /5回のうち 1回/.test(r[0]) && /今週 1 \/ 3/.test(r[1]), 'her ride card: one tap, counts towards the week', r);
  p = await page(b, day('2026-12-28'), { profile: 'T' });
  await p.evaluate(() => { startSession('T_LEGS'); __tap('t_hipth'); __tap('t_squat'); }); await p.reload(); await p.waitForTimeout(300);
  r = await p.evaluate(() => { document.getElementById('confirm-ok').click(); return [S.day, tNext().ex.exId, tNext().si, document.getElementById('session-body').textContent.slice(0, 12)]; });
  ok(r[0] === 'T_LEGS' && r[1] === 't_hipth' && r[2] === 1, 'closing the app mid-session: it carries on', r);
  ok(!p._errs.length, 'no errors', p._errs);

  const src = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  ok(/APP_VERSION='6\.[4-9]'/.test(src), 'version 6.4 or later');
  await b.close(); server.close(); console.log(`\n${pass} passed, ${fail} failed`); if (fail) process.exit(1);
})().catch(e => { console.error(e); process.exit(1); });
