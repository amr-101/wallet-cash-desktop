'use strict';
// ترخيص العميل (يشتغل في الـ main process): بصمة جهاز + توكن موقّع من السيرفر + فترة تجريبية 7 أيام
const fs = require('fs'), path = require('path'), os = require('os'), crypto = require('crypto'), http = require('http'), https = require('https');
const DAY = 864e5;
function fingerprint() {
  let id = '';
  try {
    if (process.platform === 'win32') { const o = require('child_process').execFileSync('reg', ['query', 'HKLM\\SOFTWARE\\Microsoft\\Cryptography', '/v', 'MachineGuid'], { encoding: 'utf8', windowsHide: true, timeout: 4000 }); const m = /MachineGuid\s+REG_SZ\s+(\S+)/.exec(o); if (m) id = m[1]; }
    else if (fs.existsSync('/etc/machine-id')) id = fs.readFileSync('/etc/machine-id', 'utf8').trim();
  } catch (e) {}
  if (!id) { const macs = [].concat(...Object.values(os.networkInterfaces())).filter(n => n && !n.internal && n.mac && n.mac !== '00:00:00:00:00:00').map(n => n.mac).sort(); id = os.hostname() + '|' + ((os.cpus()[0] || {}).model || '') + '|' + (macs[0] || ''); }
  return crypto.createHash('sha256').update('cashtech-fp-v1|' + id).digest('hex');
}
function recCode(rs, fp, seq, day) { return String(crypto.createHmac('sha256', rs).update('rec|' + fp + '|' + seq + '|' + day).digest().readUInt32BE(0) % 1e8).padStart(8, '0'); }
function verifyToken(tok, pem) {
  try { const [b, s] = String(tok).split('.'); const pad = x => Buffer.from(x.replace(/-/g, '+').replace(/_/g, '/'), 'base64');
    if (!pem || !crypto.verify(null, Buffer.from(b), crypto.createPublicKey(pem), pad(s))) return null; return JSON.parse(pad(b).toString('utf8')); } catch (e) { return null; }
}
function post(base, p, body, timeout) {
  return new Promise((res, rej) => { const u = new URL(base), lib = u.protocol === 'https:' ? https : http, d = JSON.stringify(body);
    const r = lib.request({ hostname: u.hostname, port: u.port || (u.protocol === 'https:' ? 443 : 80), path: u.pathname.replace(/\/$/, '') + p, method: 'POST', timeout: timeout || 8000, headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(d) } },
      rs => { let s = ''; rs.on('data', c => s += c); rs.on('end', () => { let j = {}; try { j = JSON.parse(s); } catch (e) {} res({ status: rs.statusCode, body: j }); }); });
    r.on('timeout', () => r.destroy(new Error('timeout'))); r.on('error', rej); r.end(d); });
}
function createLicense(o) { // { dir, serverUrl, publicKey, fingerprint?, now? }
  const file = path.join(o.dir, 'license.json'), now = o.now || Date.now, fp = o.fingerprint || fingerprint();
  const load = () => { try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) { return {}; } };
  const save = x => fs.writeFileSync(file, JSON.stringify(x));
  const configured = () => !!(o.serverUrl && o.publicKey);
  function status() {
    const L = load(), t = now(), base = { fp: fp.slice(0, 12) };
    if (L.lastSeen && t < L.lastSeen - 3600e3) return Object.assign(base, { mode: 'blocked' }); // رجوع بساعة الجهاز
    L.lastSeen = Math.max(L.lastSeen || 0, t);
    const lic = L.license && verifyToken(L.license, o.publicKey);
    if (lic && lic.fp === fp && !lic.type) {
      const left = Math.ceil((lic.exp - t) / DAY), info = { name: lic.cust, business: lic.biz, exp: lic.exp, daysLeft: left };
      save(L);
      if (lic.st === 'revoked') return Object.assign(base, info, { mode: 'revoked' });
      if (lic.st === 'suspended') return Object.assign(base, info, { mode: 'suspended' });
      if (t > lic.exp) return Object.assign(base, info, { mode: 'expired' });
      return Object.assign(base, info, { mode: 'active', stale: !lic.off && t - lic.iat > 45 * DAY }); // مفيش قفل بسبب انقطاع النت: بيتحدد بتاريخ الانتهاء الموقّع
    }
    const tr = L.trial && verifyToken(L.trial, o.publicKey);
    if (!L.trialStart) L.trialStart = t;
    const start = Math.min(L.trialStart, tr && tr.fp === fp ? tr.start : Infinity), left = Math.ceil((start + 7 * DAY - t) / DAY);
    save(L);
    return Object.assign(base, { mode: left > 0 ? 'trial' : 'trial-expired', daysLeft: Math.max(left, 0), exp: start + 7 * DAY });
  }
  async function ensureTrial() { const L = load(); if (!configured() || L.trial) return; try { const r = await post(o.serverUrl, '/api/trial', { fingerprint: fp }); if (r.status === 200 && verifyToken(r.body.token, o.publicKey)) { const x = load(); x.trial = r.body.token; save(x); } } catch (e) {} }
  async function activate(code) {
    if (!configured()) return { ok: false, error: 'سيرفر الترخيص غير مُعد في هذا الإصدار' };
    let r; try { r = await post(o.serverUrl, '/api/activate', { code: String(code || ''), fingerprint: fp }); } catch (e) { return { ok: false, error: 'مقدرتش أوصل لسيرفر الترخيص. اتأكد من الإنترنت' }; }
    if (r.status !== 200) return { ok: false, error: (r.body && r.body.error) || 'فشل التفعيل' };
    const tk = verifyToken(r.body.token, o.publicKey); if (!tk || tk.fp !== fp) return { ok: false, error: 'رد غير موثوق من السيرفر' };
    const L = load(); L.license = r.body.token; save(L); return { ok: true, status: status() };
  }
  async function revalidate() { const L = load(), lic = L.license && verifyToken(L.license, o.publicKey); if (!configured() || !lic) return; try { const r = await post(o.serverUrl, '/api/validate', { licId: lic.lic, fingerprint: fp }); if (r.status === 200 && verifyToken(r.body.token, o.publicKey)) { L.license = r.body.token; save(L); } } catch (e) {} }
  // ---- أوفلاين ----
  const requestCode = () => fp.match(/.{8}/g).join('-');
  function applyToken(str) {
    if (!o.publicKey) return { ok: false, error: 'المفتاح العام غير مُعد في هذا الإصدار' };
    const raw = String(str || '').trim(), tk = verifyToken(raw, o.publicKey);
    if (!tk || tk.type === 'trial') return { ok: false, error: 'ملف التفعيل غير صالح' };
    if (tk.fp !== fp) return { ok: false, error: 'ملف التفعيل ده لجهاز تاني' };
    const L = load(), cur = L.license && verifyToken(L.license, o.publicKey);
    if (cur && cur.lic === tk.lic && cur.iat > tk.iat) return { ok: false, error: 'ملف التفعيل ده أقدم من الحالي' };
    L.license = raw; save(L); return { ok: true, status: status() };
  }
  function recover(code) { // كود استعادة 8 أرقام من المزوّد: بيتحقق أوفلاين، لمرة واحدة، وصالح يوم أو يومين
    const L = load(), t = now();
    if (L.recLock && L.recLock > t) return { ok: false, error: 'محاولات كتير. حاول بعد ' + Math.ceil((L.recLock - t) / 60000) + ' دقيقة' };
    const tk = L.license && verifyToken(L.license, o.publicKey);
    if (!tk || tk.fp !== fp || !tk.rs) return { ok: false, error: 'كود الاستعادة غير متاح على هذا الجهاز' };
    code = String(code || '').trim(); const day = Math.floor(t / DAY), last = L.recLast || 0;
    for (const d of [day, day - 1]) for (let s = last + 1; s <= last + 25; s++) if (recCode(tk.rs, fp, s, d) === code) { L.recLast = s; L.recFails = 0; save(L); return { ok: true }; }
    L.recFails = (L.recFails || 0) + 1; if (L.recFails >= 5) { L.recLock = t + 15 * 60e3; L.recFails = 0; } save(L); return { ok: false, error: 'كود الاستعادة غير صالح' };
  }
  return { status, activate, revalidate, ensureTrial, fingerprint: () => fp, file, requestCode, applyToken, recover };
}
module.exports = { createLicense, fingerprint, verifyToken, recCode };
