'use strict';
// خادم محلي بيستقبل رسائل SMS من تطبيق الأندرويد على نفس الشبكة (واي فاي المحل).
// الربط: كود من 6 أرقام (5 دقايق، 5 محاولات) ← مفتاح سري لكل جهاز. كل رسالة موقّعة HMAC-SHA256.
const http = require('http'), crypto = require('crypto'), fs = require('fs'), path = require('path');
const MAX_BODY = 64 * 1024;
function hmac(secret, s) { return crypto.createHmac('sha256', secret).update(s, 'utf8').digest('hex'); }
function sigOk(a, b) { try { const x = Buffer.from(String(a), 'hex'), y = Buffer.from(String(b), 'hex'); return x.length === y.length && x.length > 0 && crypto.timingSafeEqual(x, y); } catch (e) { return false; } }
function createSmsServer(dir, opts) {
  opts = opts || {}; const file = path.join(dir, 'sms-link.json'); const now = opts.now || Date.now;
  let st = { devices: [], queue: [], seen: [], state: {} }; try { st = Object.assign(st, JSON.parse(fs.readFileSync(file, 'utf8'))); } catch (e) {}
  if (!st.state || typeof st.state !== 'object') st.state = {};
  // حالة كل رسالة: q = وصلت الكمبيوتر ولسه ماتعالجتش، done/dup/held/rej/linked/bad = قرار البرنامج
  const setState = (key, s, n) => { st.state[key] = { s: String(s).slice(0, 12), n: String(n || '').slice(0, 160), at: now() }; };
  let code = null, server = null, port = 0;
  const save = () => { try { fs.mkdirSync(dir, { recursive: true }); const t = file + '.tmp'; fs.writeFileSync(t, JSON.stringify(st)); fs.renameSync(t, file); } catch (e) {} };
  const send = (res, c, o) => { const b = JSON.stringify(o); res.writeHead(c, { 'Content-Type': 'application/json; charset=utf-8', 'Content-Length': Buffer.byteLength(b) }); res.end(b); };
  const dev = id => st.devices.find(d => d.id === id);
  function handle(req, res) {
    let n = 0; const chunks = [];
    req.on('data', c => { n += c.length; if (n > MAX_BODY) { send(res, 413, { error: 'big' }); req.destroy(); } else chunks.push(c); });
    req.on('end', () => {
      if (res.writableEnded) return; let b = {}; try { b = chunks.length ? JSON.parse(Buffer.concat(chunks).toString('utf8')) : {}; } catch (e) { return send(res, 400, { error: 'json' }); }
      if (req.method !== 'POST') return send(res, 404, { error: 'nf' });
      if (req.url === '/pair') {
        if (!code || code.exp < now() || code.tries >= 5) return send(res, 403, { error: 'no-code' });
        code.tries++; if (String(b.code) !== code.v) return send(res, 403, { error: 'bad-code' });
        const d = { id: crypto.randomBytes(6).toString('hex'), name: String(b.name || 'Android').slice(0, 40), secret: crypto.randomBytes(32).toString('hex'), ts: now(), last: now() };
        st.devices.push(d); code = null; save(); return send(res, 200, { id: d.id, secret: d.secret });
      }
      const d = dev(req.headers['x-device']); if (!d) return send(res, 401, { error: 'device' });
      if (req.url === '/ping') {
        const ts = Number(b.ts), hasQ = b.q != null, q = Math.max(0, Math.floor(Number(b.q) || 0)), old = Math.max(0, Number(b.old) || 0);
        const msg = hasQ ? ['ping', ts, q, old].join('\n') : 'ping\n' + ts;
        if (!(Math.abs(now() - ts) < 10 * 60e3) || !sigOk(req.headers['x-sig'], hmac(d.secret, msg))) return send(res, 401, { error: 'sig' });
        d.last = now(); if (hasQ) { d.q = q; d.old = old; d.qAt = now(); } save(); return send(res, 200, { ok: true, t: now(), pend: st.queue.length });
      }
      if (req.url === '/status') {
        // الموبايل بيسأل عن حالة رسايله: وصلت؟ اتسجلت؟ مكررة؟ مستنية مراجعة؟
        const ts = Number(b.ts), ids = Array.isArray(b.ids) ? b.ids.map(String).slice(0, 200) : [];
        if (!(Math.abs(now() - ts) < 10 * 60e3) || !sigOk(req.headers['x-sig'], hmac(d.secret, 'status\n' + ts + '\n' + ids.join(',')))) return send(res, 401, { error: 'sig' });
        d.last = now(); const out = {}; ids.forEach(i => { const k = st.state[d.id + ':' + i]; out[i] = k ? k.s : (st.seen.indexOf(d.id + ':' + i) > -1 ? 'q' : 'none'); });
        save(); return send(res, 200, { ok: true, st: out });
      }
      if (req.url === '/sms') {
        // man = رسالة مسترجعة يدوي من صندوق الوارد على الموبايل (1.4.2). التوقيع بيغطيها عشان محدش يشيل العلامة في السكة.
        const id = String(b.id || ''), from = String(b.from || ''), body = String(b.body || ''), ts = Number(b.ts) || 0, man = b.man === 1 || b.man === true;
        const sigMsg = [id, from, ts, body].concat(man ? ['man'] : []).join('\n');
        if (!id || !body || body.length > 4000 || !sigOk(req.headers['x-sig'], hmac(d.secret, sigMsg))) return send(res, 401, { error: 'sig' });
        d.last = now(); const key = d.id + ':' + id;
        const dup = st.seen.indexOf(key) > -1;
        if (!dup) { st.seen.push(key); if (st.seen.length > 3000) { st.seen.slice(0, st.seen.length - 2000).forEach(k => { delete st.state[k]; }); st.seen = st.seen.slice(-2000); } st.queue.push(Object.assign({ id: key, from, body, ts, rcv: now(), dev: d.id }, man ? { man: 1 } : {})); setState(key, 'q'); }
        save(); return send(res, 200, { ok: true, dup, s: st.state[key] ? st.state[key].s : 'q' });
      }
      return send(res, 404, { error: 'nf' });
    });
  }
  return {
    listen(p, host) { return new Promise((ok, no) => { let tries = 0; const tryPort = pp => { server = http.createServer(handle); server.once('error', e => { if (e.code === 'EADDRINUSE' && tries++ < 10) tryPort(pp + 1); else no(e); }); server.listen(pp, host || '0.0.0.0', () => { port = server.address().port; ok(port); }); }; tryPort(p || 8765); }); },
    close() { try { server && server.close(); } catch (e) {} },
    newCode() { code = { v: String(crypto.randomInt(0, 1e6)).padStart(6, '0'), exp: now() + 5 * 60e3, tries: 0 }; return { code: code.v, exp: code.exp }; },
    info() { return { port, now: now(), code: code && code.exp > now() ? { code: code.v, exp: code.exp } : null, devices: st.devices.map(d => ({ id: d.id, name: d.name, ts: d.ts, last: d.last, q: d.q, old: d.old, qAt: d.qAt })), pending: st.queue.length }; },
    peek() { return st.queue.slice(0, 50); },
    mark(list) { (Array.isArray(list) ? list : []).slice(0, 200).forEach(x => { if (x && x.id && st.seen.indexOf(String(x.id)) > -1) setState(String(x.id), x.s, x.n); }); save(); return true; },
    state(id) { return st.state[id] || null; },
    ack(ids) { const s = new Set(ids || []); st.queue = st.queue.filter(m => !s.has(m.id)); save(); return true; },
    unpair(id) { st.devices = st.devices.filter(d => d.id !== id); save(); return true; },
    _hmac: hmac
  };
}
module.exports = { createSmsServer, hmac };
