// اختبار خادم SMS المحلي: الربط بالكود، التوقيع، منع التكرار، الطابور
const os = require('os'), fs = require('fs'), path = require('path'), http = require('http');
const { createSmsServer, hmac } = require('../sms-server');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sms-')); let fail = 0; const ok = (c, m) => { if (!c) { fail++; console.log('FAIL:', m); } };
const call = (port, p, body, h) => new Promise(r => { const b = JSON.stringify(body || {}); const q = http.request({ host: '127.0.0.1', port, path: p, method: 'POST', headers: Object.assign({ 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(b) }, h || {}) }, res => { let d = ''; res.on('data', c => d += c); res.on('end', () => r({ s: res.statusCode, j: JSON.parse(d || '{}') })); }); q.end(b); });
(async () => {
  let t = 1e12; const srv = createSmsServer(dir, { now: () => t }); const port = await srv.listen(18765, '127.0.0.1');
  ok((await call(port, '/pair', { code: '000000' })).s === 403, 'pair without code refused');
  const c = srv.newCode().code; ok(/^\d{6}$/.test(c), 'code 6 digits');
  ok((await call(port, '/pair', { code: c === '111111' ? '222222' : '111111' })).s === 403, 'wrong code refused');
  const pr = await call(port, '/pair', { code: c, name: 'Phone' }); ok(pr.s === 200 && pr.j.secret && pr.j.id, 'paired');
  ok((await call(port, '/pair', { code: c })).s === 403, 'code single use');
  const d = pr.j, msg = { id: 'm1', from: 'VF-Cash', ts: 123, body: 'تم استلام مبلغ 750 جنيه' };
  const h = { 'X-Device': d.id, 'X-Sig': hmac(d.secret, ['m1', 'VF-Cash', 123, msg.body].join('\n')) };
  ok((await call(port, '/sms', msg, { 'X-Device': d.id, 'X-Sig': 'abcd' })).s === 401, 'bad sig refused');
  ok((await call(port, '/sms', Object.assign({}, msg, { body: 'تم استلام مبلغ 9999 جنيه' }), h)).s === 401, 'tampered body refused');
  ok((await call(port, '/sms', msg, { 'X-Device': 'nope', 'X-Sig': h['X-Sig'] })).s === 401, 'unknown device refused');
  ok((await call(port, '/sms', msg, h)).s === 200, 'sms accepted'); ok((await call(port, '/sms', msg, h)).s === 200, 'replay ok but deduped');
  ok(srv.peek().length === 1 && srv.peek()[0].body === msg.body, 'one queued item');
  ok(srv.ack([srv.peek()[0].id]) && srv.peek().length === 0, 'ack clears');
  ok((await call(port, '/ping', { ts: t }, { 'X-Device': d.id, 'X-Sig': hmac(d.secret, 'ping\n' + t) })).s === 200, 'ping ok');
  ok((await call(port, '/ping', { ts: t - 3600e3 }, { 'X-Device': d.id, 'X-Sig': hmac(d.secret, 'ping\n' + (t - 3600e3)) })).s === 401, 'old ping refused');
  const c2 = srv.newCode().code; for (let i = 0; i < 5; i++) await call(port, '/pair', { code: c2 === '999999' ? '888888' : '999999' }); ok((await call(port, '/pair', { code: c2 })).s === 403, 'code locked after 5 tries');
  srv.close(); const s2 = createSmsServer(dir, { now: () => t }); ok(s2.info().devices.length === 1, 'devices persisted'); s2.unpair(d.id); ok(s2.info().devices.length === 0, 'unpair');
  console.log(fail ? 'SMS TESTS FAILED ' + fail : 'SMS TESTS PASSED'); process.exit(fail ? 1 : 0);
})();
