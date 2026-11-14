'use strict';
// طبقة قاعدة البيانات: ملف JSON واحد + نسخ احتياطية. بدون أي اعتماد على Electron (عشان تتختبر لوحدها).
const fs = require('fs');
const path = require('path');

const pad = (n) => String(n).padStart(2, '0');
function stamp(d) {
  d = d || new Date();
  return d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate()) + '-' + pad(d.getHours()) + pad(d.getMinutes()) + pad(d.getSeconds());
}
const NAME_RE = /^[A-Za-z0-9_.\-]+\.json$/;
const BK_RE = /^cashtech-([a-z\-]+)-\d{8}-\d{6}(?:-\d+)?\.json$/;
const KEEP = { auto: 40, manual: 60, shift: 30 }; // أي نوع تاني بيتحفظ منه 20

function createStore(dir, opts) {
  opts = opts || {};
  const file = path.join(dir, 'cashtech-db.json');
  const prev = file + '.prev';
  const tmp = file + '.tmp';
  const bdir = path.join(dir, 'backups');
  let pending = null;
  let timer = null;

  function ensure() { fs.mkdirSync(bdir, { recursive: true }); }

  function readValid(f) {
    const t = fs.readFileSync(f, 'utf8');
    JSON.parse(t);
    return t;
  }

  function load() {
    ensure();
    let corrupt = false;
    for (const f of [file, tmp, prev]) {
      if (!fs.existsSync(f)) continue;
      try { return { text: readValid(f), corrupt: corrupt, file: file }; }
      catch (e) {
        corrupt = true;
        try { fs.copyFileSync(f, path.join(bdir, 'corrupt-' + stamp() + '-' + path.basename(f).replace(/[^\w.\-]/g, '_') + '.json')); } catch (_) {}
      }
    }
    return { text: null, corrupt: corrupt, file: file };
  }

  function writeNow(text) {
    ensure();
    fs.writeFileSync(tmp, text, 'utf8');
    if (fs.existsSync(file)) { try { fs.copyFileSync(file, prev); } catch (_) {} }
    try { fs.renameSync(tmp, file); }
    catch (e) { fs.writeFileSync(file, text, 'utf8'); try { fs.unlinkSync(tmp); } catch (_) {} }
  }

  function flush() {
    if (timer) { clearTimeout(timer); timer = null; }
    if (pending === null) return true;
    const t = pending;
    pending = null;
    try { writeNow(t); return true; }
    catch (e) { pending = t; if (opts.onError) opts.onError(e); return false; }
  }

  function queue(text) {
    pending = String(text);
    if (timer) clearTimeout(timer);
    timer = setTimeout(flush, 300);
  }

  function list() {
    ensure();
    return fs.readdirSync(bdir).filter((n) => BK_RE.test(n)).map((n) => {
      const s = fs.statSync(path.join(bdir, n));
      return { name: n, tag: BK_RE.exec(n)[1], size: s.size, mtime: s.mtimeMs };
    }).sort((a, b) => b.mtime - a.mtime);
  }

  function prune() {
    const groups = {};
    list().forEach((b) => { (groups[b.tag] = groups[b.tag] || []).push(b); });
    Object.keys(groups).forEach((tag) => {
      const keep = KEEP[tag] || 20;
      groups[tag].slice(keep).forEach((b) => { try { fs.unlinkSync(path.join(bdir, b.name)); } catch (_) {} });
    });
  }

  function backup(tag) {
    tag = /^[a-z\-]+$/.test(tag || '') ? tag : 'manual';
    flush();
    if (!fs.existsSync(file)) return null;
    ensure();
    const base = 'cashtech-' + tag + '-' + stamp();
    let name = base + '.json';
    for (let i = 1; fs.existsSync(path.join(bdir, name)); i++) name = base + '-' + i + '.json';
    fs.copyFileSync(file, path.join(bdir, name));
    prune();
    return name;
  }

  function autoIfDue(hours) {
    const last = list().filter((b) => b.tag === 'auto')[0];
    if (!last || Date.now() - last.mtime > (hours || 12) * 36e5) return backup('auto');
    return null;
  }

  function read(name) {
    if (!NAME_RE.test(name || '')) throw new Error('bad name');
    return readValid(path.join(bdir, name));
  }

  function exportTo(dest) {
    flush();
    if (!fs.existsSync(file)) throw new Error('no db');
    fs.copyFileSync(file, dest);
    return dest;
  }

  return { file: file, dir: dir, bdir: bdir, load: load, queue: queue, flush: flush, backup: backup, list: list, read: read, autoIfDue: autoIfDue, exportTo: exportTo };
}

module.exports = { createStore: createStore, stamp: stamp };
