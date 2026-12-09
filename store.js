'use strict';
// طبقة حفظ البيانات: ملف قاعدة بيانات JSON + نسخ احتياطية. بدون أي اعتماد على Electron عشان تتختبر لوحدها.
const fs = require('fs');
const path = require('path');
const pad = n => String(n).padStart(2, '0');
function stamp(d) {
  d = d || new Date();
  return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + '_' + pad(d.getHours()) + '-' + pad(d.getMinutes()) + '-' + pad(d.getSeconds());
}
function createStore(dir, opts) {
  opts = opts || {};
  const keep = opts.keep || 60;
  const delay = opts.delay === undefined ? 250 : opts.delay;
  const file = path.join(dir, 'cashtech-data.json');
  const bdir = path.join(dir, 'Backups');
  fs.mkdirSync(bdir, { recursive: true });
  let pending = null, timer = null;
  function load() { try { return fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : ''; } catch (e) { return ''; } }
  function write(json) {
    const tmp = file + '.tmp';
    fs.writeFileSync(tmp, json, 'utf8');
    if (fs.existsSync(file)) { try { fs.copyFileSync(file, file + '.prev'); } catch (e) {} }
    fs.renameSync(tmp, file);
  }
  function flush() { if (timer) { clearTimeout(timer); timer = null; } if (pending !== null) { const j = pending; pending = null; write(j); } }
  function save(json) { pending = String(json); if (timer) clearTimeout(timer); timer = setTimeout(() => { try { flush(); } catch (e) {} }, delay); }
  function list() { return fs.readdirSync(bdir).filter(f => /^cashtech-backup-.*\.json$/.test(f)).sort(); }
  function backup(reason) {
    flush();
    if (!fs.existsSync(file)) return { ok: false };
    const safe = String(reason || 'manual').replace(/[^a-z0-9-]/gi, '');
    const name = 'cashtech-backup-' + stamp() + '-' + safe + '.json';
    const dest = path.join(bdir, name);
    fs.copyFileSync(file, dest);
    const all = list();
    while (all.length > keep) { try { fs.unlinkSync(path.join(bdir, all.shift())); } catch (e) { break; } }
    return { ok: true, name: name, path: dest };
  }
  function info() {
    const all = list(); const last = all.length ? all[all.length - 1] : null;
    let lastMs = 0, lastTxt = '';
    if (last) { try { const st = fs.statSync(path.join(bdir, last)); lastMs = st.mtimeMs; lastTxt = st.mtime.toLocaleString('ar-EG'); } catch (e) {} }
    return { dir: dir, file: file, backups: bdir, count: all.length, last: lastTxt, lastMs: lastMs };
  }
  return { dir: dir, file: file, bdir: bdir, load: load, save: save, flush: flush, backup: backup, info: info, list: list };
}
module.exports = { createStore, stamp };
