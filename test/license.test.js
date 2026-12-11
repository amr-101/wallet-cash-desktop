// اختبار محرك الترخيص (NM2 / NMT1) — يستخرج المحرك من app/index.html ويجرّبه بتواريخ مختلفة
const fs = require('fs'), path = require('path'), vm = require('vm'), crypto = require('crypto');
const html = fs.readFileSync(path.join(__dirname, '..', 'app', 'index.html'), 'utf8').replace(/\r\n/g, '\n');
const a = html.indexOf('/* license / NM2 */'), b = html.indexOf('function licv()');
if (a < 0 || b < 0) throw new Error('engine block not found');
const kp = crypto.generateKeyPairSync('ec', { namedCurve: 'prime256v1' });
const priv = kp.privateKey.export({ format: 'jwk' });
const pub = Buffer.concat([Buffer.from([4]), Buffer.from(priv.x, 'base64url'), Buffer.from(priv.y, 'base64url')]).toString('base64url');
const src = html.slice(a, b).replace(/var LIC_PUB='[^']*'/, "var LIC_PUB='" + pub + "'");
const sign = (p, tag) => { const pb = Buffer.from(JSON.stringify(p)).toString('base64url'); const sig = crypto.sign('sha256', Buffer.from(pb), { key: kp.privateKey, dsaEncoding: 'ieee-p1363' }); return tag + '.' + pb + '.' + sig.toString('base64url'); };
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL:', m); } };
const files = { a: null }; const DEV = 'AAAA-BBBB-CCCC-DDDD';
function boot(S) {
  const ctx = { window: { desktop: { deviceInfo: async () => ({ id: DEV, host: 'PC', os: 'Win' }), licGet: async () => files.a, licPut: async (s) => { files.a = JSON.parse(JSON.stringify(s)); return true; } } }, S, save() {}, crypto: crypto.webcrypto, atob, btoa, TextEncoder, TextDecoder, Date, Math, Object, Array, Set, JSON, String, Number, Uint8Array, console };
  vm.createContext(ctx); vm.runInContext(src, ctx); return ctx;
}
const at = (ctx, iso) => { ctx.NOWF = () => new Date(iso + 'T12:00:00'); };
const run = (ctx, code) => vm.runInContext(code, ctx);
(async () => {
  let S = {}, c = boot(S); at(c, '2026-12-01'); await run(c, 'loadLicense()');
  ok(c.LIC.state === 'trial' && c.LIC.trialLeft === 7, 'trial starts with 7 days'); ok(run(c, 'licOk()'), 'trial writable');
  at(c, '2026-12-07'); await run(c, 'loadLicense()'); ok(c.LIC.state === 'trial' && c.LIC.trialLeft === 1, 'day 6 trial left 1');
  at(c, '2026-12-08'); await run(c, 'loadLicense()'); ok(c.LIC.state === 'trial_expired' && !run(c, 'licOk()'), 'trial expired -> read only');
  // امتداد التجربة
  const ext = (o) => sign(Object.assign({ v: 1, k: 'ext', dev: DEV, days: 3, sn: 'T1', iat: '2026-12-08', exp: '2026-12-20' }, o), 'NMT1');
  let r = await run(c, 'activateCode(' + JSON.stringify(ext({ dev: 'FFFF-FFFF-FFFF-FFFF' })) + ')'); ok(!r.ok, 'ext other device rejected');
  r = await run(c, 'activateCode(' + JSON.stringify(ext({ exp: '2026-12-01' })) + ')'); ok(!r.ok, 'ext expired code rejected');
  r = await run(c, 'activateCode(' + JSON.stringify(ext({}).slice(0, -3) + 'abc') + ')'); ok(!r.ok, 'ext bad signature rejected');
  r = await run(c, 'activateCode(' + JSON.stringify(ext({})) + ')'); ok(r.ok && c.LIC.state === 'trial' && c.LIC.trialLeft === 3, 'ext +3 days from today: ' + r.message);
  r = await run(c, 'activateCode(' + JSON.stringify(ext({})) + ')'); ok(!r.ok, 'ext reuse rejected');
  // NM2
  const lic = (o) => sign(Object.assign({ v: 2, dev: DEV, plan: 'basic', center: 'محل', br: 'رئيسي', sn: 'S1', iat: '2026-12-08', exp: '2027-01-07', mu: 2, mc: 3, wa: 0, feat: ['sms'] }, o), 'NM2');
  r = await run(c, 'activateCode("NM2.bad.bad")'); ok(!r.ok, 'garbage rejected');
  r = await run(c, 'activateCode(' + JSON.stringify(lic({ dev: 'FFFF-FFFF-FFFF-FFFF' })) + ')'); ok(!r.ok, 'other device rejected');
  r = await run(c, 'activateCode(' + JSON.stringify(lic({ exp: '2026-12-01', sn: 'S0' })) + ')'); ok(!r.ok, 'expired code rejected');
  r = await run(c, 'activateCode(' + JSON.stringify(lic({ st: '2026-12-20', sn: 'S9' })) + ')'); ok(!r.ok && /يبدأ/.test(r.message), 'future start rejected');
  const code1 = lic({}); r = await run(c, 'activateCode(' + JSON.stringify(code1) + ')'); ok(r.ok && c.LIC.state === 'active' && c.LIC.daysLeft === 30, 'activate ok: ' + r.message);
  r = await run(c, 'activateCode(' + JSON.stringify(code1) + ')'); ok(!r.ok, 'same code twice rejected');
  r = await run(c, 'activateCode(' + JSON.stringify(ext({ sn: 'T2' })) + ')'); ok(!r.ok, 'ext rejected while active');
  ok(run(c, 'licLimit("mc")') === 3 && run(c, 'licLimit("mu")') === 2, 'limits applied');
  ok(run(c, 'hasFeat("sms")') && !run(c, 'hasFeat("rep")'), 'basic plan: only opened features');
  // سماح ثم قراءة فقط
  at(c, '2027-01-07'); await run(c, 'loadLicense()'); ok(c.LIC.state === 'active', 'last day active');
  at(c, '2027-01-08'); await run(c, 'loadLicense()'); ok(c.LIC.state === 'grace' && run(c, 'licOk()') && c.LIC.daysLeft === 3, 'grace day1 writable, 3 left');
  at(c, '2027-01-10'); await run(c, 'loadLicense()'); ok(c.LIC.state === 'grace' && c.LIC.daysLeft === 1, 'grace last day');
  at(c, '2027-01-11'); await run(c, 'loadLicense()'); ok(c.LIC.state === 'expired' && !run(c, 'licOk()'), 'after grace -> read only');
  ok(run(c, 'licLimit("mc")') === 0 && run(c, 'hasFeat("rep")'), 'read-only: no limits, viewing allowed');
  // تجديد
  r = await run(c, 'activateCode(' + JSON.stringify(lic({ sn: 'S2', plan: 'pro', exp: '2027-02-10', feat: undefined })) + ')'); ok(r.ok && c.LIC.state === 'active' && run(c, 'hasFeat("rep")'), 'renewal (pro) works: ' + r.message);
  // استمرارية الحالة وعدم إعادة التجربة
  S = {}; c = boot(S); at(c, '2027-01-12'); await run(c, 'loadLicense()'); ok(c.LIC.state === 'active', 'state persists from files even if data is wiped');
  // تلاعب بالتاريخ
  at(c, '2027-01-05'); await run(c, 'loadLicense()'); ok(c.LIC.state === 'tamper' && !run(c, 'licOk()'), 'clock rollback -> tamper');
  r = await run(c, 'activateCode(' + JSON.stringify(lic({ sn: 'S3' })) + ')'); ok(!r.ok, 'no activation during tamper');
  console.log(fail ? 'FAILED ' + fail : 'ALL PASSED', '(' + pass + ' checks)'); process.exit(fail ? 1 : 0);
})().catch((e) => { console.log('ERROR', e); process.exit(1); });
