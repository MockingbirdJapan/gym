// v6.3 checks — run from the repo root:  node tests/v63.js
// Covers: inverse chains (automatic / your own second weight, the 3.5 kg floor, history per mode), the SET ON THE NANO line,
// first set in a new mode, eccentric +30% from 4 Jan, the one-time default change, Notion text.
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



const MON = '2026-12-21T12:00:00+09:00', THU24 = '2026-12-24T12:00:00+09:00', THU31 = '2026-12-31T12:00:00+09:00', THU7 = '2027-01-07T12:00:00+09:00', SAT26 = '2026-12-26T12:00:00+09:00', SAT9 = '2027-01-09T12:00:00+09:00', WED6 = '2027-01-06T12:00:00+09:00';
const n = (k, r, p, plus) => Object.assign({ kind: 'work', wu: false, in: k, total: k, kg: k, reps: r, rpe: p }, plus != null ? { plus } : {});
const h = (day, sets) => [{ date: day + 'T08:00:00.000Z', day, session: 'NANO', sets }];
const H = () => ({ 'nano_hr_spreader~chain': h('2026-12-17', [n(30, 10, 6), n(30, 10, 6)]), 'nano_rear_ecl~chain': h('2026-12-17', [n(8, 12, 6)]), 'nano_lcurl_cuff~ecc': h('2026-12-19', [n(15, 8, 6, 3)]) });
const txt = (p, s) => p.evaluate(x => document.querySelector(x).textContent, s);
(async () => {
  await new Promise(r => server.listen(0, r)); URL = `http://127.0.0.1:${server.address().port}/`;
  const b = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {}); let p, r;

  console.log('Numbers');
  p = await page(b, THU24, { data: { history: H() } });
  r = await p.evaluate(() => [33, 28, 22, 16, 9, 20, 5, 4, 3.5].map(k => autoPlus(k, 'inv')));
  ok(r.join() === '-13,-11,-9,-6,-4,-8,-1,0,0', 'automatic −40%, whole kg, never ends under 3.5 kg', r);
  ok(await p.evaluate(() => NANO_KG.every(k => k + autoPlus(k, 'inv') >= 3.5 && autoPlus(k, 'inv') <= 0 && Number.isInteger(autoPlus(k, 'inv')))), 'holds for every weight on the Nano');
  ok(await p.evaluate(() => plusFit(-16, 20, 'inv') === -16 && plusFit(-20, 20, 'inv') === -16 && plusFit(-16, 10, 'inv') === -6), '20 −16 is the most it allows; your number shrinks with the weight');
  ok(await p.evaluate(() => autoPlus(20, 'chain') === 5 && autoPlus(20, 'ecc', 'nfam_pd') === 4 && autoPlus(20, 'ecc', 'nfam_lcurl') === 4), 'chain and eccentric unchanged this year');
  ok(await p.evaluate(() => { const ids = NANO_DEF.flatMap(d => d.v.map(v => v[0])); return ids.every(i => EX[i + '~inv'] && muscleOf(i + '~inv') === muscleOf(i)); }), 'every attachment has an inverse history, counted for the same muscle');

  console.log('Nano day');
  r = await p.evaluate(() => { beginSession('NANO'); startLive(); const o = {}; S.exercises.forEach((e, i) => { if (!e.skipped) o[e.exId] = [e.sets[0].v, document.querySelector('#excard-' + i + ' .dial').textContent]; }); return o; });
  ok(/~inv$/.test(r.nfam_hr[0]) && /~inv$/.test(r.nfam_rear[0]) && /~chain$/.test(r.nfam_spress[0]) && /~ecc$/.test(r.nfam_pd[0]), 'high row and rear-delt fly start in inverse; press chain, pulldown eccentric', r);
  ok(/SET ON THE NANO: INVERSE 33 −13$/.test(r.nfam_hr[1]) && /INVERSE 9 −4$/.test(r.nfam_rear[1]), 'card says what to set: about 10% over the last chain weight', r);
  ok(/CHAIN · second weight \+25%/.test(r.nfam_spress[1]) && /SET ON THE NANO: STANDARD$/.test(r.nfam_curl[1]), 'no history yet → the mode and its share', r);
  await p.evaluate(() => __open('nfam_hr'));
  r = await p.evaluate(() => [S.currentKg, S.currentPlus, document.getElementById('plus-v').textContent, document.getElementById('plus-t').textContent, document.getElementById('plus-dial').textContent, [...document.querySelectorAll('#modal-var .var-o')].map(x => x.textContent)]);
  ok(r[0] === 33 && r[2] === '−13' && /INVERSE −kg \(auto\) · starts 33, ends 20 kg/.test(r[3]) && /INVERSE 33 −13/.test(r[4]) && r[5].includes('INVERSE'), 'set window: 33 −13, starts 33, ends 20', r);
  r = await p.evaluate(() => { S.currentKg = 40; updateKgDisplay(); updatePlus(); return S.currentPlus; }); ok(r === -16, 'follows the main weight (40 → −16)', r);
  await p.click('.plus-row button:nth-of-type(2)'); r = await p.evaluate(() => [S.currentPlus, S.plusMan, document.getElementById('plus-t').textContent]);
  ok(r[0] === -15 && r[1] && /yours/.test(r[2]), 'plus button makes the drop smaller; the number is now yours', r);
  r = await p.evaluate(() => { for (let i = 0; i < 80; i++) adjPlus(-1); const a = S.currentPlus; for (let i = 0; i < 80; i++) adjPlus(1); const z = S.currentPlus; for (let i = 0; i < 12; i++) adjPlus(-1); return [a, z, S.currentPlus]; });
  ok(r[0] === -36 && r[1] === 0 && r[2] === -12, 'stops at the floor and at 0', r);
  await p.evaluate(() => { S.currentKg = 34; updatePlus(); S.currentReps = 10; S.currentRpe = 7; logSet(); });
  r = await p.evaluate(() => ({ s: __ex('nfam_hr').sets[0], rest: document.getElementById('rest-logged').textContent, next: document.getElementById('rest-next-content').textContent }));
  ok(r.s.in === 34 && r.s.plus === -12 && r.s.plusMan && /34 −12/.test(r.rest), 'logged as 34 −12', r);
  ok(/rear-delt fly/.test(r.next) && /SET ON THE NANO: INVERSE 9 −4/.test(r.next), 'rest screen: what to set for the next exercise', r.next);
  await p.evaluate(() => skipRest());
  ok(/34−12/.test(await p.evaluate(() => document.getElementById('session-body').textContent)), 'set square shows 34−12');
  r = await p.evaluate(() => { __open('nfam_hr'); const a = S.currentPlus; closeModal(); return a; }); ok(r === -12, 'next set keeps your number', r);
  r = await p.evaluate(() => { const e = __ex('nfam_hr'); const i = S.exercises.indexOf(e); openModal(i, 0); setSetMode('chain'); const a = [e.sets[0].plus, e.sets[0].plusMan]; setSetMode('std'); const c = e.sets[0].plus; setSetMode('inv'); S.currentKg = 34; S.plusMan = true; S.currentPlus = -12; S.currentReps = 10; S.currentRpe = 7; logSet(); skipRest(); return [a, c, e.sets[0].plus]; });
  ok(r[0][0] === 9 && !r[0][1] && r[1] === undefined && r[2] === -12, 'changing the mode of a logged set never keeps the wrong sign', r);
  r = await p.evaluate(() => { endSession(); return buildNotionPayload(); }); const note = r.properties.Notes.rich_text.map(x => x.text.content).join('');
  ok(/Nano high row: S1 34−12.*×10@7 \[spreader · inverse\]/.test(note) && /34 −12/.test(JSON.stringify(r)), 'Notion: 34−12 [spreader · inverse]', note);
  ok(await p.evaluate(() => S.history['nano_hr_spreader~inv'][0].sets[0].plus === -12 && S.history['nano_hr_spreader~chain'].length === 1), 'own history per mode'); ok(!p._errs.length, 'no errors', p._errs);
  await p.evaluate(() => { localStorage.removeItem('gym_active'); }); await p.clock.setFixedTime(new Date(THU31)); await p.reload(); await p.waitForTimeout(200);
  r = await p.evaluate(() => { beginSession('NANO'); openModal(S.exercises.findIndex(e => e.exId === 'nfam_hr'), 0); return [S.currentKg, S.currentPlus, S.plusMan, document.getElementById('plus-dial').textContent]; });
  ok(r[0] === 34 && r[1] === -12 && r[2] && /INVERSE 34 −12/.test(r[3]), 'next week: your weight and your second weight are back', r); await p.close();

  console.log('January');
  p = await page(b, THU7, { data: { history: H() } });
  r = await p.evaluate(() => { beginSession('NANO'); const e = __ex('nfam_hr'); return e.sets.map((s, i) => suggestFor(e, i).v); });
  ok(r.length === 3 && r[0] < r[1] && r[1] === 33, 'normal week, first time in a mode: lighter first set, then the top weight', r);
  r = await p.evaluate(() => [autoPlus(20, 'ecc', 'nfam_lcurl'), autoPlus(20, 'ecc', 'nfam_ohe'), autoPlus(20, 'ecc', 'nfam_pd'), autoPlus(20, 'chain', 'nfam_push')]);
  ok(r.join() === '6,6,4,5', 'from 4 Jan: leg curl and overhead extension +30%, pulldown +20%, chain +25%', r);
  r = await p.evaluate(() => { const K = 'nano_hr_spreader'; S.history[K + '~inv'] = [{ date: '2027-01-02T08:00:00.000Z', day: '2027-01-02', sets: [{ kind: 'work', in: 44, total: 44, kg: 44, reps: 10, rpe: 7, plus: -18 }] }]; delete S.history[K + '~chain']; return firstInMode(EQ('nano'), K).v; });
  ok(r === 40, 'going back from inverse to standard starts about 10% lighter', r); await p.close();
  p = await page(b, WED6, { data: {} }); r = await p.evaluate(() => { beginSession('WED'); const e = __ex('nfam_ohe'); return dialFor(e, 0); }); ok(/ECCENTRIC<\/b> · second weight \+30%/.test(r), 'overhead extension card shows +30%', r); await p.close();
  p = await page(b, SAT26, { data: { history: H() } }); r = await p.evaluate(() => { beginSession('SAT'); return dialFor(__ex('nfam_lcurl'), 0); }); ok(/ECCENTRIC 15 \+3/.test(r), 'Sat 26 Dec leg curl still 15 +3', r); await p.close();

  console.log('One-time default change');
  p = await page(b, MON, { data: { varlast: { nfam_hr: 'nano_hr_mag~chain', nfam_rear: 'nano_rear_ecl', nfam_push: 'nano_push_rope~chain' } } });
  await p.evaluate(() => { localStorage.removeItem('gym_fix_v63'); }); await p.evaluate(() => localStorage.setItem('gym_varlast', JSON.stringify({ nfam_hr: 'nano_hr_mag~chain', nfam_rear: 'nano_rear_ecl', nfam_push: 'nano_push_rope~chain' }))); await p.reload(); await p.waitForTimeout(200);
  r = await p.evaluate(() => [JSON.parse(localStorage.getItem('gym_varlast')), JSON.parse(localStorage.getItem('gym_fix_v63')).varlast]);
  ok(r[0].nfam_hr === 'nano_hr_mag~inv' && r[0].nfam_rear === 'nano_rear_ecl~inv' && r[0].nfam_push === 'nano_push_rope~chain' && r[1].nfam_hr === 'nano_hr_mag~chain', 'keeps your attachment, switches the three to inverse, keeps a backup', r);
  await p.evaluate(() => { const v = JSON.parse(localStorage.getItem('gym_varlast')); v.nfam_hr = 'nano_hr_mag'; localStorage.setItem('gym_varlast', JSON.stringify(v)); }); await p.reload(); await p.waitForTimeout(200);
  ok(await p.evaluate(() => JSON.parse(localStorage.getItem('gym_varlast')).nfam_hr === 'nano_hr_mag'), 'runs once: your later choice sticks');
  r = await p.evaluate(() => { beginSession('MON'); return S.exercises.find(e => e.exId === 'nfam_row1').sets.find(s => s.kind !== 'wu').v; }); ok(r === 'nano_row_dh~inv', 'Monday one-arm row starts in inverse', r);
  ok(await p.evaluate(() => { openNanoGuide(); const t = document.getElementById('nguide-body').textContent; return /Inverse \(−40%\)/.test(t) && !/use this for everything/.test(t); }), 'guide updated'); ok(!p._errs.length, 'no errors', p._errs); await p.close();
  ok(/APP_VERSION='6\.[3-9]'/.test(fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8')), 'version 6.3 or later');
  await b.close(); server.close(); console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})();
