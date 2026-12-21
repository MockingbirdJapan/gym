// v6.1 checks — run from the repo root:  node tests/v61.js
// Covers: the 17 Dec history move, default modes per Nano exercise, remembered attachment + mode, automatic / manual +kg,
// Nano-day pairs (rest + next up), BD back squat on Saturday, the standing press in the weekly review.
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const ROOT = path.join(__dirname, '..');
const server = http.createServer((q, r) => { r.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); fs.createReadStream(path.join(ROOT, 'index.html')).pipe(r); });
let pass = 0, fail = 0;
function ok(c, n, i) { if (c) pass++; else fail++; console.log((c ? '  ✓ ' : '  ✗ ') + n + (c || i === undefined ? '' : '  → ' + JSON.stringify(i))); }
const OLD = ['gym_v4_migrated', 'gym_bars_0928', 'gym_dur_seeded', 'gym_fix_b0921', 'gym_fix_v52off', 'gym_fix_v53test', 'gym_fix_v54', 'gym_satfix', 'gym_fix_v56', 'gym_fix_v60'];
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

const THU07 = '2027-01-07T15:00:00+09:00', THU14 = '2027-01-14T15:00:00+09:00', WED06 = '2027-01-06T15:00:00+09:00', SAT09 = '2027-01-09T15:00:00+09:00';
const nset = (k, r, p) => ({ kind: 'work', wu: false, in: k, total: k, kg: k, reps: r, rpe: p });
const D17 = { history: { 'nano_push_atlas~chain': [{ date: '2026-12-17T08:40:00.000Z', day: '2026-12-17', session: 'NANO', sets: [nset(20, 10, 6), nset(20, 10, 6)] }],
  'nano_pd_rot8~chain': [{ date: '2026-12-17T08:20:00.000Z', day: '2026-12-17', session: 'NANO', sets: [nset(25, 8, 7)] }] },
  prs: { 'nano_push_atlas~chain': 20 }, varlast: { nfam_pd: 'nano_pd_rot8', nfam_push: 'nano_push_atlas', fam_camber_row: 'camber_row_wide' } };
(async () => {
  await new Promise(r => server.listen(0, r)); URL = `http://127.0.0.1:${server.address().port}/`;
  const b = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {}); let p, r;

  console.log('One-time fix (19 Dec)');
  p = await page(b, '2026-12-19T16:00:00+09:00', { data: D17 });
  r = await p.evaluate(() => ({ h: Object.keys(S.history).sort(), sap: S.history['nano_sap_atlas~chain'][0].sets.length, prs: S.prs, vl: JSON.parse(localStorage.getItem('gym_varlast')), fix: JSON.parse(localStorage.getItem('gym_fix_v61')) }));
  ok(r.h.join() === 'nano_pd_rot8~chain,nano_sap_atlas~chain' && r.sap === 2, '17 Dec Atlas "pushdowns" → straight-arm pulldown (chain)', r.h);
  ok(r.prs['nano_sap_atlas~chain'] === 20 && r.prs['nano_push_atlas~chain'] === undefined, 'PR moved with it', r.prs);
  ok(JSON.stringify(r.vl) === '{"fam_camber_row":"camber_row_wide"}' && r.fix.moved.length === 1 && r.fix.varlast.nfam_pd === 'nano_pd_rot8', 'Nano attachment memory reset once; non-Nano kept; backup kept', r);
  await p.evaluate(() => { const v = JSON.parse(localStorage.getItem('gym_varlast')); v.nfam_hr = 'nano_hr_mag~chain'; localStorage.setItem('gym_varlast', JSON.stringify(v)); }); await p.reload(); await p.waitForTimeout(200);
  ok(await p.evaluate(() => JSON.parse(localStorage.getItem('gym_varlast')).nfam_hr === 'nano_hr_mag~chain'), 'runs once only'); ok(!p._errs.length, 'no errors', p._errs); await p.close();
  p = await page(b, '2026-12-18T16:00:00+09:00', { data: D17 }); ok(await p.evaluate(() => !!S.history['nano_push_atlas~chain'] && !localStorage.getItem('gym_fix_v61')), 'does nothing before 19 Dec'); await p.close();

  console.log('Default modes, then your last choice');
  p = await page(b, THU07, {});
  r = await p.evaluate(() => { const v = k => { beginSession(k); const o = Object.fromEntries(S.exercises.filter(e => EX[e.exId].nano).map(e => [e.exId, e.sets.find(s => s.kind !== 'wu').v])); S.ended = true; S.day = null; return o; }; return Object.assign(v('NANO'), v('WED'), v('SAT'), v('MON')); });
  ok(r.nfam_spress === 'nano_spress_kaz~chain' && r.nfam_push === 'nano_push_ergo~chain', 'chain: standing press, pushdown', r);
  ok(r.nfam_pd === 'nano_pd_rbar~ecc' && r.nfam_ohe === 'nano_ohe_strap~ecc' && r.nfam_lcurl === 'nano_lcurl_cuff~ecc', 'eccentric: pulldown, overhead extension, leg curl', r);
  ok(['nfam_curl', 'nfam_lat', 'nfam_sap', 'nfam_latlow'].every(k => r[k] && !r[k].includes('~')), 'standard: curl, laterals, straight-arm pulldown', r);
  ok(['nfam_hr', 'nfam_rear', 'nfam_row1'].every(k => /~inv$/.test(r[k])), 'inverse (v6.3): rows, rear delts', r);
  r = await p.evaluate(() => { beginSession('NANO'); startLive(); __open('nfam_hr'); setSetMode('chain'); __log(30, 10, 7); __open('nfam_push'); setSetVar('nano_push_rope'); setSetMode('std'); __log(20, 12, 8); endSession(); localStorage.removeItem('gym_active'); return 1; });
  await p.clock.setFixedTime(new Date(THU14));
  r = await p.evaluate(() => { beginSession('NANO'); const g = id => __ex(id).sets.find(s => s.kind !== 'wu').v; return [g('nfam_hr'), g('nfam_push')]; });
  ok(r.join() === 'nano_hr_spreader~chain,nano_push_rope', 'next week starts from your last attachment + mode', r); ok(!p._errs.length, 'no errors', p._errs); await p.close();

  console.log('+kg: automatic, then yours');
  p = await page(b, THU07, {});
  r = await p.evaluate(() => { beginSession('NANO'); startLive(); const o = {};
    __open('nfam_pd'); S.currentKg = 45; updateKgDisplay(); updatePlus(); o.a = [S.currentPlus, document.getElementById('plus-t').textContent];
    S.currentKg = 50; updatePlus(); o.b = S.currentPlus; S.currentKg = 3.5; updatePlus(); o.min = S.currentPlus; S.currentKg = 45; updatePlus(); __log(45, 10, 8);
    __open('nfam_spress'); S.currentKg = 15; updatePlus(); o.chain = S.currentPlus; adjPlus(1); adjPlus(1); S.currentKg = 20; updatePlus(); o.man = [S.currentPlus, document.getElementById('plus-t').textContent]; __log(20, 10, 7);
    renderSession(); o.chip = [...document.querySelectorAll('.sc-wt')].map(e => e.textContent).filter(x => /\+/.test(x));
    endSession(); o.notes = buildNotionPayload().properties.Notes.rich_text[0].text.content; localStorage.removeItem('gym_active'); return o; });
  ok(r.a[0] === 9 && /\(auto\)/.test(r.a[1]) && /lift 45, lower 54 kg/.test(r.a[1]), 'eccentric 45 kg → +9 (auto), lower 54', r.a);
  ok(r.b === 10 && r.min === 1, 'follows the weight (50 → +10), never below +1', r);
  ok(r.chain === 4 && r.man[0] === 6 && !/auto/.test(r.man[1]), 'chain 15 → +4; once you change it, your number stays', r.man);
  ok(r.chip.includes('45+9') && r.chip.includes('20+6'), 'set squares show 45+9', r.chip); ok(/45\+9×10@8/.test(r.notes) && /20\+6×10@7/.test(r.notes), 'Notion notes carry the +kg', r.notes);
  await p.clock.setFixedTime(new Date(THU14));
  r = await p.evaluate(() => { beginSession('NANO'); startLive(); __open('nfam_spress'); const a = [S.currentPlus, S.plusMan]; closeModal(); __open('nfam_pd'); const b = S.currentPlus; closeModal(); return [a, b]; });
  ok(r[0][0] === 6 && r[0][1] === true, 'your own +6 comes back next week', r); ok(!p._errs.length, 'no errors', p._errs); await p.close();

  console.log('Nano-day pairs');
  p = await page(b, THU07, {});
  r = await p.evaluate(() => { beginSession('NANO'); startLive(); renderSession(); const o = { ban: [...document.querySelectorAll('.pair-banner')].map(e => e.textContent) };
    __open('nfam_pd'); S.currentKg = 45; S.currentReps = 10; S.currentRpe = 8; logSet(); o.r1 = S.restTotal; o.n1 = document.getElementById('rest-next-content').textContent;
    closeModal(); __open('nfam_push'); S.currentKg = 20; S.currentReps = 12; S.currentRpe = 8; logSet(); o.r2 = S.restTotal; o.n2 = document.getElementById('rest-next-content').textContent; return o; });
  ok(r.ban.length === 2 && /Nano pulldown ↔ Nano pushdown/.test(r.ban[0]) && /Nano high row ↔ Nano one-arm rear-delt fly/.test(r.ban[1]), 'two pair banners: HIGH and SHOULDER', r.ban);
  ok(r.r1 === 60 && /Nano pushdown/.test(r.n1) && r.r2 === 90 && /Nano pulldown/.test(r.n2), '60 s to the partner, 90 s after both, next up alternates', r); ok(!p._errs.length, 'no errors', p._errs); await p.close();

  console.log('Saturday: BD back squat');
  p = await page(b, SAT09, {});
  r = await p.evaluate(() => { beginSession('SAT'); startLive(); const ei = S.exercises.findIndex(e => e.slot === 'sat_squat'); const ex = S.exercises[ei]; const ok1 = ex.picks.includes('bd_squat'); window.gymConfirm = (m, yes) => yes(); swapAltSel(ei, { value: 'bd_squat' }); const ex2 = S.exercises[ei]; const before = e1Cur('ssb_w');
    const i = ex2.sets.findIndex(s => s.kind !== 'wu'); openModal(ei, i); __log(40, 5, 7); endSession(); return { ok1, id: ex2.exId, before, after: e1Cur('ssb_w'), h: !!S.history.bd_squat }; });
  ok(r.ok1 && r.id === 'bd_squat' && r.h && r.before === r.after, 'BD back squat is a Saturday option with its own history; SSB e1RM unchanged', r);
  ok(await p.evaluate(() => muscleOf('nfam_spress') === 'Incline press' && muscleOf('nano_spress_kaz~chain') === 'Incline press'), 'standing press counts as incline press in the weekly review');
  ok(!p._errs.length, 'no errors', p._errs); await p.close();
  ok(/APP_VERSION='6\.[1-9]'/.test(fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8')), 'version 6.1 or later');
  await b.close(); server.close(); console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
