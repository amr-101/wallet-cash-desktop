// اختبار حساب رسوم التحويل (1 ج ثابتة / إنستا باي 0.1% بحد أدنى 0.5 وأقصى 20)
const fs = require('fs'), path = require('path'), vm = require('vm');
const html = fs.readFileSync(path.join(__dirname, '..', 'app', 'index.html'), 'utf8').replace(/\r\n/g, '\n');
const src = html.match(/var TRF=.*?\n/)[0] + html.match(/function trFee.*?\n/)[0];
const ctx = { r2: x => Math.round(x * 100) / 100, Math }; vm.createContext(ctx); vm.runInContext(src, ctx);
const f = (t, a) => vm.runInContext('trFee(' + JSON.stringify({ type: t }) + ',' + a + ')', ctx);
const cases = [['vf', 5000, 1], ['et', 10, 1], ['ip', 100, 0.5], ['ip', 499, 0.5], ['ip', 500, 0.5], ['ip', 505, 0.51], ['ip', 1000, 1], ['ip', 5000, 5], ['ip', 20000, 20], ['ip', 50000, 20]];
let bad = 0; cases.forEach(([t, a, e]) => { const g = f(t, a); if (g !== e) { bad++; console.log('FAIL', t, a, 'got', g, 'expected', e); } });
console.log(bad ? 'FAILED ' + bad : 'FEE TESTS PASSED (' + cases.length + ')'); process.exit(bad ? 1 : 0);
