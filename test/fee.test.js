// اختبار محرك رسوم التحويل (قواعد قابلة للتعديل: نفس الشبكة / شبكة أخرى، ثابت أو نسبة)
const fs = require('fs'), path = require('path'), vm = require('vm');
const html = fs.readFileSync(path.join(__dirname, '..', 'app', 'index.html'), 'utf8').replace(/\r\n/g, '\n');
const m = html.match(/\/\* fee engine \*\/([\s\S]*?)\/\* \/fee engine \*\//); if (!m) { console.log('fee engine block not found'); process.exit(1); }
const ctx = {}; vm.createContext(ctx); vm.runInContext(m[1], ctx);
const f = (t, a, oth) => vm.runInContext('trFee(' + JSON.stringify({ type: t }) + ',' + a + ',' + (oth ? '{type:"_"}' : 'null') + ')', ctx);
const cases = [['vf', 5000, 0, 1], ['et', 10, 0, 1], ['ip', 100, 0, 0.5], ['ip', 499, 0, 0.5], ['ip', 500, 0, 0.5], ['ip', 505, 0, 0.51], ['ip', 1000, 0, 1], ['ip', 1234.5, 0, 1.23], ['ip', 5000, 0, 5], ['ip', 20000, 0, 20], ['ip', 50000, 0, 20],
  ['vf', 100, 1, 1], ['vf', 1000, 1, 5], ['vf', 5000, 1, 15], ['vf', 100000, 1, 15], ['vf', 0, 0, 0], ['vf', -5, 1, 0]];
let bad = 0; cases.forEach(([t, a, o, e]) => { const g = f(t, a, o); if (g !== e) { bad++; console.log('FAIL', t, a, o ? 'other' : 'same', 'got', g, 'expected', e); } });
// القواعد المعدّلة من الإعدادات تتطبّق
vm.runInContext("var S={fees:{vf:{same:{m:'pct',fix:0,pct:1,min:3,max:0},oth:{m:'fix',fix:7,pct:0,min:0,max:0}}}}", ctx);
[['vf', 100, 0, 3], ['vf', 1000, 0, 10], ['vf', 1000, 1, 7]].forEach(([t, a, o, e]) => { const g = f(t, a, o); if (g !== e) { bad++; console.log('FAIL custom', t, a, o, 'got', g, 'expected', e); } });
console.log(bad ? 'FAILED ' + bad : 'FEE TESTS PASSED (' + (cases.length + 3) + ')'); process.exit(bad ? 1 : 0);
