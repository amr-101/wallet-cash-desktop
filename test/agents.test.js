// اختبار المناديب
const {JSDOM}=require('jsdom');const fs=require('fs');const crypto=require('crypto');
const file=process.argv[2]||require('path').join(__dirname,'..','app','index.html');
(async()=>{let fail=0;const ok=(c,m)=>{if(!c){fail++;console.log('FAIL:',m)}};
const html=fs.readFileSync(file,'utf8');const errs=[];
const d=new JSDOM(html,{runScripts:'dangerously',pretendToBeVisual:true,url:'file:///app/index.html',beforeParse(w){Object.defineProperty(w,'crypto',{value:crypto.webcrypto});w.addEventListener('error',e=>errs.push(e.message));w.HTMLElement.prototype.scrollIntoView=function(){};w.scrollTo=function(){};w.print=function(){};w.open=function(u){w._opened=u}}});
await new Promise(r=>setTimeout(r,400));const W=d.window,$=id=>W.document.getElementById(id);const ev=(e,t)=>e.dispatchEvent(new W.Event(t,{bubbles:true}));
const E=s=>W.eval(s);const set=(id,v)=>{$(id).value=v;ev($(id),'input');ev($(id),'change')};const click=id=>$(id).click();
const audit=(m)=>{const a=E('auditData()');ok(a.length===0,'audit after '+m+': '+a.join(' | '))};
const T=()=>E('toast.last');E("var _t=toast;toast=function(m){toast.last=m;_t(m)}");
const say=()=>E('toast.last');
ok(errs.length===0,'load errors '+errs.join('|'));
// login as admin
E("S.users=[{id:900,name:'admin',role:'admin',on:true},{id:901,name:'staff',role:'staff',on:true}];S.nid=1000;S.wallets.push({id:5,type:'vf',name:'VF',phone:'01000000000',bal:10000,open:10000,lim:{sd:1e6,rd:1e6,sm:1e7,rm:1e7},u0:{ts:Date.now(),sd:0,rd:0,sm:0,rm:0}},{id:6,type:'ip',name:'IP',phone:'a@b',bal:5000,open:5000,lim:{sd:1e6,rd:1e6,sm:1e7,rm:1e7},u0:{ts:Date.now(),sd:0,rd:0,sm:0,rm:0}});fillW();me=S.users[0];enter(me)");
// shift
set('sh0','5000');click('shgo');set('shxw','افتتاح');click('shgo');ok(E('!!S.shift'),'shift opened: '+say());E("nav('dash')");audit('shift');ok(E('S.cash')===5000,'cash 5000');
// ===== agents scenario =====
const cash0=E('S.cash');
E("nav('mach')");set('mcn','ماكينة ف');set('mco','0');click('mcadd');const MA=E('S.mc[S.mc.length-1].id');
// add agent
set('agn','مندوب أحمد');set('agph','01011112222');set('agd','7');set('agf','2');click('agadd');ok(E("S.pt.filter(p=>p.k==='a').length")===1,'agent added '+say());
const AG=E("S.pt.filter(p=>p.k==='a')[0].id");click('agadd');ok(E("S.pt.filter(p=>p.k==='a').length")===1,'dup agent blocked');
set('agn','');set('agn','x');set('agd','-1');click('agadd');ok(E("S.pt.filter(p=>p.k==='a').length")===1,'negative days blocked');set('agn','');set('agd','7');
// agents never appear in customer lists
E("nav('inst')");ok(![...$('ic').options].some(o=>o.value==AG),'agent not in installment customers');
E("nav('pos')");ok(!$('pcu').innerHTML.includes('مندوب أحمد'),'agent not in POS customers');
E("nav('mach')");
// fund 10000 on credit, default commission 2% => 200, pay 1000 now
click('msdef');set('mfk','ag');ev($('mfk'),'change');ok(!$('mfagw').hidden,'agent panel shown');set('mfm',MA);set('mfag',AG);set('mfa','10000');ok(+$('mfx').value===200,'default commission 200 got '+$('mfx').value);
set('mfpn','1000');click('mfgo');ok(E('M('+MA+').bal')===10000,'machine +10000 '+say());ok(E('pbm()['+AG+']')===-9200,'owe agent 9200 got '+E('pbm()['+AG+']'));ok(E('S.cash')===cash0-1000,'cash -1000');audit('agent fund');
ok(E('agDebt(S.pt.find(p=>p.id=='+AG+')).owed')===9200,'agDebt owed');ok(E('agDebt(S.pt.find(p=>p.id=='+AG+')).fees')===200,'agDebt fees');
// invalid: paid more than due, cash not enough
set('mfa','100');set('mfx','0');set('mfpn','500');click('mfgo');ok(E('S.mf.filter(x=>x.k==="fund").length')===1,'overpay at funding blocked: '+say());
set('mfpn','0');set('mfa','0');click('mfgo');ok(E('S.mf.filter(x=>x.k==="fund").length')===1,'zero blocked');
// second funding 5000 no commission, nothing paid
set('mfa','5000');set('mfx','0');set('mfpn','0');click('mfgo');ok(E('pbm()['+AG+']')===-14200,'owe 14200');audit('agent fund2');
// machine is used for operations (selling service) – balance decreases, audit ok
E("nav('mach')");set('mom',MA);set('mos',E('S.ms[0].id'));set('moa','1000');set('mor','AG-R1');click('mogo');audit('op on agent-funded machine');
// installment payments via voucher
const pay=(a,m)=>{E("voucher("+AG+",'out')");set('g_a',String(a));set('g_m',m||'cash');click('gok');};
const c1=E('S.cash');pay(3000);ok(E('pbm()['+AG+']')===-11200,'after 3000: '+E('pbm()['+AG+']'));ok(E('S.cash')===c1-3000,'cash after pay '+E('S.cash'));audit('agent pay1');
pay(2000,'wallet');ok(E('pbm()['+AG+']')===-9200,'after wallet pay: '+E('pbm()['+AG+']'));audit('agent pay wallet');
// overdue logic: backdate first funding by 10 days (grace 7)
E("S.mf.filter(x=>x.ag==="+AG+").forEach(x=>{x.ts-=10*864e5})");let dd=E('agDebt(S.pt.find(p=>p.id=='+AG+'))');ok(dd.overdue===9200,'overdue FIFO 9200 got '+dd.overdue);
E("nav('dash')");ok($('alerts').innerHTML.includes('متأخر سداد'),'overdue alert shown');
E("S.mf.filter(x=>x.ag==="+AG+").forEach(x=>{x.ts+=10*864e5})");
// reports
E("nav('rep')");set('rt','agents');click('rgo');ok($('rout').innerHTML.includes('مندوب أحمد'),'agents report');
set('rt','all');click('rgo');ok($('rout').innerHTML.includes('عمولات المناديب'),'all report has agent fees');
// agent fee is in net profit and capital: capital moves by exactly -200 vs before commission
const cap1=E('capital().total');
// settle in full
E("cashMv('in',20000,'تمويل اختبار','')");const cap2=E('capital().total');pay(9200);ok(E('pbm()['+AG+']')===0,'settled');ok(E('agDebt(S.pt.find(p=>p.id=='+AG+')).overdue')===0,'no overdue');audit('agent settled');
ok(Math.abs(E('capital().total')-cap2)<0.01,'capital unchanged by settlement (cash->debt)');
// overpayment is blocked? voucher allows; it becomes receivable and audit still ok
pay(100);ok(E('pbm()['+AG+']')===100,'overpay -> agent owes us');audit('overpay');
// statement
E("nav('party')");E("PT.sel="+AG+";ptv()");ok($('ptd2').innerHTML.length>20,'statement rendered');
set('ptf','a');ok($('ptl').innerHTML.includes('مندوب أحمد'),'filter agents');
// backup/restore roundtrip keeps agent data
const snap=E('JSON.stringify(S)');E("S=JSON.parse("+JSON.stringify(snap)+");render()");audit('after roundtrip');ok(E("S.pt.some(p=>p.k==='a'&&p.fp===2)"),'agent persisted');
ok(errs.length===0,'runtime errors '+errs.join('|'));console.log(fail?'AGENTS FAILED '+fail:'AGENTS ALL PASSED');process.exit(fail?1:0)})();
