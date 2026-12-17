// v6.0 checks — run from the repo root:  node tests/v60.js
// Covers: the Nano week, position hints, the guide, attachments + modes with separate history, the 0.5 → 1 kg step, the bar check,
// the one-time repair (camber rows, SSB / bench e1RM, Nano on), tested SSB singles, Nano day ⇄ warehouse day, T untouched.
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const ROOT = path.join(__dirname, '..');
const server = http.createServer((q, r) => { r.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); fs.createReadStream(path.join(ROOT, 'index.html')).pipe(r); });
let pass = 0, fail = 0;
function ok(c, n, i) { if (c) pass++; else fail++; console.log((c ? '  ✓ ' : '  ✗ ') + n + (c || i === undefined ? '' : '  → ' + JSON.stringify(i))); }
const OLD = ['gym_v4_migrated', 'gym_bars_0928', 'gym_dur_seeded', 'gym_fix_b0921', 'gym_fix_v52off', 'gym_fix_v53test', 'gym_fix_v54', 'gym_satfix', 'gym_fix_v56'];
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
  await pg.reload(); await pg.waitForTimeout(250);
  await pg.evaluate(() => { window.__ex = id => S.exercises.find(e => e.exId === id); window.__open = id => { const ex = __ex(id); const i = ex.sets.findIndex(s => s.kind !== 'wu' && s.in == null); openModal(S.exercises.indexOf(ex), i); return i; };
    window.__log = (kg, r, p) => { S.currentKg = kg; S.currentReps = r; S.currentRpe = p; logSet(); closeModal(); }; window.__ids = k => { beginSession(k); const a = S.exercises.filter(e => !e.skipped).map(e => e.exId); S.ended = true; S.day = null; return a; }; });
  return pg;
}
const THU17 = '2026-12-17T15:00:00+09:00', MON21 = '2026-12-21T15:00:00+09:00', WED06 = '2027-01-06T15:00:00+09:00', THU07 = '2027-01-07T15:00:00+09:00', SAT09 = '2027-01-09T15:00:00+09:00', FEB11 = '2027-02-11T15:00:00+09:00', MAR13 = '2027-03-13T15:00:00+09:00';
(async () => {
  await new Promise(r => server.listen(0, r)); URL = `http://127.0.0.1:${server.address().port}/`;
  const b = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {}); let p, r;

  console.log('One-time repair on the phone');
  p = await page(b, THU17, { data: PHONE });
  r = await p.evaluate(() => ({ w: S.history.camber_row_wide.map(e => e.day), t: S.history.trap_row.map(e => [e.day, e.eq, e.sets.map(s => s.total)]), prs: S.prs, b: S.e1.bench.cur, s: S.e1.ssb_w.cur, nano: SET.nano, fix: JSON.parse(localStorage.getItem('gym_fix_v60')), saved: JSON.parse(localStorage.getItem('gym_history')).trap_row.length }));
  ok(r.w.join() === '2026-11-11,2026-12-16', 'camber wide keeps only 11 Nov + 16 Dec', r.w);
  ok(JSON.stringify(r.t) === JSON.stringify([['2026-11-18', 'trap', [75.5, 84.5, 94.5]], ['2026-11-25', 'trap', [95.5, 104.5]]]), '18 + 25 Nov moved to Trap-bar row with 34.5 kg bar totals', r.t);
  ok(r.prs.camber_row_wide === 80.2 && r.prs.trap_row === 104.5 && r.prs.bench_bd === 105, 'PRs rebuilt, others untouched', r.prs);
  ok(r.b === 105 && r.s === 145 && r.nano === 'installed', 'bench e1RM 105, SSB e1RM 145, Nano week on', r);
  ok(r.fix.rows.length === 3 && r.fix.prs.camber_row_wide === 91.2 && r.fix.e1.ssb_w.cur === 154.7 && r.fix.e1.bench.cur === 103.1 && r.saved === 2, 'originals kept in gym_fix_v60, result saved');
  await p.evaluate(() => { SET.nano = 'off'; saveSettings(); S.e1.ssb_w.cur = 150; saveData(); }); await p.reload(); await p.waitForTimeout(200);
  r = await p.evaluate(() => [SET.nano, S.e1.ssb_w.cur, S.history.trap_row.length]); ok(r.join() === 'off,150,2', 'runs once only', r);
  await p.close();
  p = await page(b, '2026-12-16T15:00:00+09:00', { data: PHONE }); r = await p.evaluate(() => [S.history.camber_row_wide.length, localStorage.getItem('gym_fix_v60')]); ok(r[0] === 5 && !r[1], 'does nothing before 17 Dec'); await p.close();
  p = await page(b, THU17, {}); ok(await p.evaluate(() => SET.nano === 'installed' && !S.history.trap_row) && !p._errs.length, 'empty phone: no errors', p._errs); await p.close();
  p = await page(b, THU17, { profile: 'T' }); r = await p.evaluate(() => [SET.nano, localStorage.getItem('gym_fix_v60'), nanoOn(), Object.keys(TPL()).length]); ok(r[0] === 'off' && !r[2] && !p._errs.length, "T's profile untouched", r); await p.close();

  console.log('The week');
  p = await page(b, MON21, { data: PHONE });
  r = await p.evaluate(() => ({ m: __ids('MON'), w: __ids('WED'), n: __ids('NANO'), s: __ids('SAT'), th: __ids('THU'), keys: templatesFor(weekInfo(localISO())), bad: Object.values(TEMPLATES_NANO).flatMap(t => t.slots.flatMap(s => s.picks.concat(s.def).filter(i => !EX[i]))),
    sets: Object.fromEntries(['MON', 'WED', 'NANO', 'SAT'].map(k => [k, TEMPLATES_NANO[k].slots.filter(s => !(s.opt && !s.on) && EX[s.def].nano).reduce((a, s) => a + s.rx.B1.s, 0)])) }));
  ok(r.m.join() === 'bench_bd,ssb_pause_w,nfam_row1,nfam_lat', 'Mon', r.m);
  ok(r.w.join() === 'bench_bd_cg,fam_camber_row,ez_curl,nfam_sap,nfam_ohe', 'Wed: EZ curl kept, chin-ups / dead hang gone', r.w);
  ok(r.n.join() === 'nfam_press,nfam_pd,nfam_hr,nfam_push,nfam_rear,nfam_fly,nfam_curl', 'Nano day: hip → high → shoulder → low', r.n);
  ok(r.s.join() === 'ssb_w,bench_bd_pause,trap_rdl,nfam_lcurl,nfam_latlow', 'Sat', r.s);
  ok(r.sets.NANO === 22 && Object.values(r.sets).reduce((a, x) => a + x) === 40, '40 Nano sets a week, 22 on the Nano day', r.sets);
  ok(r.bad.length === 0, 'every pick exists', r.bad);
  r = await p.evaluate(() => Object.fromEntries(Object.values(TEMPLATES_NANO).flatMap(t => t.slots.map(s => s.def)).filter(d => EX[d].nano).map(d => [d, EX[EX[d].famDef].vl])));
  ok(r.nfam_row1 === 'D-HANDLE' && r.nfam_ohe === 'NEOPRENE STRAP' && r.nfam_fly === 'D-HANDLE' && r.nfam_press === 'KAZ' && r.nfam_rear === 'ECLIPSE' && r.nfam_curl === 'ATLAS BAR' && /RO-T8/.test(r.nfam_pd), 'default attachments', r);
  r = await p.evaluate(() => { const g = {}; NANO_DEF.forEach(d => { const a = muscleOf(d.id); d.v.forEach(v => { if (muscleOf(v[0] + '~ecc') !== a) g[v[0]] = [a, muscleOf(v[0])]; }); }); return { g, m: NANO_DEF.map(d => d.id + ':' + muscleOf(d.id)) }; });
  ok(!Object.keys(r.g).length && r.m.filter(x => /null/.test(x)).join() === 'nfam_pallof:null', 'weekly review counts every Nano exercise under the right muscle', r);
  await p.close();

  console.log('Thursday: Nano day or warehouse day');
  p = await page(b, THU07, {}); r = await p.evaluate(() => { SET.whClosed = { from: '2026-12-01', to: '2027-01-31' }; saveSettings(); goHome(); return [templatesFor(weekInfo(localISO())).join(), document.getElementById('day-cards').textContent]; });
  ok(r[0] === 'MON,WED,NANO,SAT' && /NANO DAY/.test(r[1]), 'warehouse closed → only the Nano day', r[0]); await p.close();
  p = await page(b, FEB11, {}); r = await p.evaluate(() => { SET.whClosed = { from: '', to: '' }; goHome(); const k = templatesFor(weekInfo(localISO())).join(); beginSession('THU'); const loc = S.sessLoc, ids = S.exercises.map(e => e.exId); openLocSwitch(); return { k, loc, ids, box: document.body.textContent.includes('Do THU · NANO DAY instead') }; });
  ok(r.k === 'MON,WED,NANO,THU,SAT' && r.loc === 'W' && r.box, 'open → both cards, and one swaps to the other', r);
  ok(!r.ids.includes('landmine_press') && r.ids.includes('fam_rear1'), 'warehouse day: no landmine press, Eclipse rear-delt fly on', r.ids); ok(!p._errs.length, 'no errors', p._errs); await p.close();

  console.log('Hints, guide, bar check');
  p = await page(b, THU07, {});
  r = await p.evaluate(() => { SET.nanoHoles.high = '24'; beginSession('NANO'); startLive(); renderSession(); const c = [...document.querySelectorAll('.nh')].map(e => e.textContent); __open('nfam_pd'); const m = document.getElementById('modal-hint').textContent; closeModal(); return { c, m }; });
  ok(r.c.length === 7 && /PUT THE NANO AT HIP · ~75 cm/.test(r.c[0]) && /knob tight/.test(r.c[0]) && /KAZ/.test(r.c[0]), 'first card: where to put it, what to clip on, knob check', r.c[0]);
  ok(/MOVE THE NANO → HIGH · hole 24/.test(r.c[1]) && /40 kg/.test(r.c[1]) && /STAYS AT HIGH/.test(r.c[2]) && /→ SHOULDER/.test(r.c[4]) && /→ LOW/.test(r.c[6]), 'move / stay prompts and your own hole number', r.c);
  ok(/HIGH · hole 24/.test(r.m) && /RO-T8/.test(r.m), 'set window shows position + attachment', r.m);
  r = await p.evaluate(() => { openNanoGuide(); const t = document.getElementById('nguide-body').textContent, a = document.getElementById('screen-nguide').classList.contains('active'); closeNanoGuide(); return { t, a, back: document.getElementById('screen-session').classList.contains('active') }; });
  ok(r.a && r.back && /MOUNT TEST/.test(r.t) && /Safety Start/.test(r.t) && /straight-arm pulldown/.test(r.t), 'guide opens from a session and goes back to it');
  ok(!p._errs.length, 'no errors', p._errs); await p.close();
  p = await page(b, WED06, { data: PHONE });
  r = await p.evaluate(() => { beginSession('WED'); startLive(); __open('fam_camber_row'); const o = { bar: document.getElementById('modal-bar').textContent, kg: S.currentKg, why: S.modal.sg && S.modal.sg.why }; document.querySelector('#modal-bar button').click(); o.opts = document.body.textContent.includes('TRAP BAR · 34.5 kg'); return o; });
  ok(/CAMBER · 20.2 kg/.test(r.bar) && r.opts, 'row set 1 names the bar and offers the trap bar', r); ok(r.kg === 25 && /restart/.test(r.why), 'camber wide restarts at 25/sleeve', r);
  await p.evaluate(() => { const x = [...document.querySelectorAll('button,div')].filter(e => !e.children.length && /TRAP BAR · 34.5 kg/.test(e.textContent)).pop(); (x.closest('button') || x).click(); }); await p.waitForTimeout(100);
  r = await p.evaluate(() => { const ex = S.exercises.find(e => e.slot === 'wed_row'); const o = { id: ex.exId, bar: document.getElementById('modal-bar').textContent, kg: S.currentKg, open: document.getElementById('screen-modal').classList.contains('active') }; __log(35, 10, 8); o.t = ex.sets.find(s => s.in != null).total; return o; });
  ok(r.id === 'trap_row' && r.open && /TRAP BAR/.test(r.bar) && r.t === 104.5, 'one tap changes the bar; the total uses 34.5 kg', r); ok(!p._errs.length, 'no errors', p._errs); await p.close();

  console.log('Weights, attachments, modes');
  p = await page(b, THU07, {});
  r = await p.evaluate(() => { const w = validWeights(EQ('nano')); return [w[0], w[1], w.includes(9.5), w.includes(10.5), w.includes(11), w[w.length - 1]]; }); ok(r.join() === '3.5,4,true,false,true,100', '3.5–10 in 0.5 kg, then 1 kg', r);
  r = await p.evaluate(() => { beginSession('NANO'); startLive(); __open('nfam_press'); const o = { chips: document.getElementById('modal-var').textContent }; __log(20, 10, 8); __open('nfam_press'); __log(20, 10, 8); __open('nfam_press'); setSetMode('ecc'); o.v = __ex('nfam_press').sets[S.modal.si].v; o.sel = [...document.querySelectorAll('#modal-var .von')].map(e => e.textContent).join(); __log(16, 8, 8); endSession(); o.h = Object.keys(S.history).filter(k => /press/.test(k)).sort().join(); o.vl = JSON.parse(localStorage.getItem('gym_varlast')).nfam_press; return o; });
  ok(/STANDARD/.test(r.chips) && /ECCENTRIC/.test(r.chips) && /CHAIN/.test(r.chips) && r.sel === 'KAZ,ECCENTRIC', 'attachment + mode buttons', r);
  ok(r.v === 'nano_press_kaz~ecc' && r.h === 'nano_press_kaz,nano_press_kaz~ecc', 'eccentric sets keep their own history', r); ok(r.vl === 'nano_press_kaz', 'next time starts in standard again', r.vl);
  ok(!p._errs.length, 'no errors', p._errs);
  await p.clock.setFixedTime(new Date('2027-01-14T15:00:00+09:00'));
  r = await p.evaluate(() => { beginSession('NANO'); startLive(); __open('nfam_press'); const std = S.currentKg; setSetMode('ecc'); const ecc = S.currentKg; setSetMode('chain'); const ch = S.currentKg, why = S.modal.sg && S.modal.sg.why; closeModal(); return { std, ecc, ch, why }; });
  ok(r.std >= 16 && r.std <= 21 && r.ecc < 20 && r.ch === 14 && /\(16\)/.test(r.why), 'next week: standard from standard, eccentric from eccentric, first chain work weight ~80% (16 of 20, ramp set 14)', r); ok(!p._errs.length, 'no errors', p._errs); await p.close();
  p = await page(b, THU07, {});
  r = await p.evaluate(() => { beginSession('NANO'); startLive(); __open('nfam_pd'); const one = document.getElementById('modal-target').textContent + document.getElementById('modal-set').textContent; setSetVar('nano_pd_mag'); const two = document.getElementById('modal-target').textContent + document.getElementById('modal-set').textContent; closeModal(); renderSession(); return { one, two, warn: document.getElementById('session-body').textContent.includes('60 kg test') }; });
  ok(r.warn, 'MAG two-hand pulldown warns about the 60 kg mount test', r); await p.close();
  p = await page(b, THU07, {}); r = await p.evaluate(() => ['fam_pushdown:ft_push_atlas', 'fam_pushdown:ft_push_ergo', 'fam_oh_ext:ft_oh_ext_ecl', 'fam_cable_curl:ft_curl_atlas', 'fam_cable_lat:ft_lateral_ecl', 'fam_rear1:ft_rear_ecl'].filter(x => { const [f, v] = x.split(':'); return !EX[f].fam.includes(v) || !EX[v]; })); ok(!r.length, 'Atlas, ergo and Eclipse on the warehouse cable families', r); await p.close();

  console.log('Maxes and goals');
  p = await page(b, MAR13, { data: PHONE });
  r = await p.evaluate(() => { beginSession('SAT'); startLive(); const ex = __ex('ssb_w'); const i = ex.sets.findIndex(s => s.kind !== 'wu'); ex.sets[i].kind = 'test'; S.exercises.forEach(e => {}); openModal(S.exercises.indexOf(ex), i); __log(62.5, 1, 9); const tot = ex.sets[i].total; endSession(); return { tot, cur: S.e1.ssb_w.cur, src: S.e1.ssb_w.hist.slice(-1)[0].src, g: GOALS }; });
  ok(r.cur === r.tot && r.src === 'test', 'a tested SSB single is the e1RM', r); ok(r.g.bench === 110 && r.g.ssb_w === 150, 'goals: bench 110, SSB 150', r.g); await p.close();

  console.log('Settings, backup, Notion');
  p = await page(b, SAT09, { data: PHONE });
  r = await p.evaluate(() => { renderSettings(); show('settings'); const t = document.getElementById('screen-settings').textContent; settingChanged('hole_low', '3'); settingChanged('nano', 'off'); const off = __ids('WED').join(); settingChanged('nano', 'installed'); return { t: /GYM NANO/.test(t) && /Hole for HIGH/.test(t) && /OPEN NANO GUIDE/.test(t), h: JSON.parse(localStorage.getItem('gym_settings')).nanoHoles.low, off }; });
  ok(r.t && r.h === '3', 'hole numbers save', r); ok(/chinups/.test(r.off) && !/nfam/.test(r.off), 'OFF brings the old week back', r.off);
  r = await p.evaluate(() => { goHistory(); const t = document.getElementById('hist-ex-list').textContent; return t; }); ok(/Trap-bar row/.test(r), 'History lists the trap-bar row'); ok(!p._errs.length, 'no errors', p._errs); await p.close();
  const src = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  ok(/APP_VERSION='6\.0'/.test(src), 'version 6.0');
  await b.close(); server.close(); console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
