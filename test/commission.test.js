// 1.3.7: شرائح العمولة (فجوات/تداخل/انكسار/تقريب) + عمولة العميل الخاصة + مين يتحمل الرسوم + المتبقي من الحدود
const {JSDOM}=require('jsdom');const fs=require('fs');const crypto=require('crypto');
const file=require('path').join(__dirname,'..','app','index.html');
(async()=>{let fail=0,n=0;const ok=(c,m)=>{n++;if(!c){fail++;console.log('FAIL:',m)}};
const html=fs.readFileSync(file,'utf8').replace(/\r\n/g,'\n');const errs=[];
const d=new JSDOM(html,{runScripts:'dangerously',pretendToBeVisual:true,url:'file:///app/index.html',beforeParse(w){Object.defineProperty(w,'crypto',{value:crypto.webcrypto});w.addEventListener('error',e=>errs.push(e.message));w.HTMLElement.prototype.scrollIntoView=function(){};w.scrollTo=function(){};w.print=function(){};w.open=function(u){w._opened=u}}});
await new Promise(r=>setTimeout(r,400));const W=d.window,$=id=>W.document.getElementById(id);const ev=(e,t)=>e.dispatchEvent(new W.Event(t,{bubbles:true}));
const E=s=>W.eval(s);const set=(id,v)=>{$(id).value=v;ev($(id),'input');ev($(id),'change')};const click=id=>$(id).click();
const audit=m=>{const a=E('auditData()');ok(a.length===0,'audit after '+m+': '+a.join(' | '))};
E("var _t=toast;toast=function(m){toast.last=m;_t(m)}");const say=()=>E('toast.last');
ok(errs.length===0,'load errors '+errs.join('|'));
E("S.users=[{id:900,name:'admin',role:'admin',on:true}];S.nid=1000;S.wallets.push({id:5,type:'vf',name:'VF',phone:'01000000000',bal:20000,open:20000,lim:{sd:1e6,rd:1e6,sm:1e7,rm:1e7},u0:{ts:Date.now(),sd:0,rd:0,sm:0,rm:0}},{id:6,type:'et',name:'ET',phone:'01100000000',bal:20000,open:20000,lim:{sd:1000,rd:5000,sm:3000,rm:1e7},u0:{ts:Date.now(),sd:200,rd:0,sm:500,rm:0}});fillW();me=S.users[0];enter(me)");
set('sh0','5000');click('shgo');set('shxw','افتتاح');click('shgo');ok(E('!!S.shift'),'shift');E("nav('dash')");audit('start');

// ===== 1) التقريب (ctVal) =====
const V=(r,a)=>E('ctVal('+JSON.stringify(r)+','+a+')');
ok(V({m:'fix',v:7,rd:0},1)===7,'fix');
ok(V({m:'k',v:5,rd:0},1250)===6.25,'per-1000 exact 6.25');
ok(V({m:'k',v:5,rd:5},1250)===10,'per-1000 round up to 5 -> 10');
ok(V({m:'k',v:5,rd:5},1000)===5,'exact multiple stays 5 (no float bump)');
ok(V({m:'k',v:5,rd:0.5},1250)===6.5,'round to 0.5 -> 6.5');
ok(V({m:'k',v:5,rd:1},1001)===6,'1001 per-1000 round 1 -> 6');
ok(V({m:'pct',v:1,rd:0},333)===3.33,'pct 1% of 333 = 3.33');
ok(V({m:'pct',v:0.3,rd:0},1000.1)===3,'pct rounding to 2 decimals');
ok(V({m:'k',v:3,rd:10},0)===0,'zero amount -> 0');
ok(V({m:'k',v:7,rd:0.5},300)===2.5,'2.1 -> 2.5');
ok(V({m:'fix',v:0.1,rd:0},5)===0.1,'small fix');
for(let a=1;a<=3000;a+=37){const c=V({m:'k',v:4,rd:5},a);ok(c%5===0&&c>=a*4/1000-1e-9&&c<a*4/1000+5,'round-up invariant @'+a+' = '+c)}

// ===== 2) فحص الشرائح (ctCheck) =====
const C=l=>E('ctCheck('+JSON.stringify(l)+')');const T=(f,t,v,m,rd)=>({from:f,to:t,m:m||'fix',v:v,rd:rd||0});
let c=C([T(0,500,5),T(500,1000,10),T(1000,0,15)]);ok(c.err.length===0&&c.warn.length===0,'clean contiguous tiers: '+JSON.stringify(c));
c=C([T(0,500,5),T(501,1000,10)]);ok(c.err.length===0&&c.warn.some(w=>w.includes('فجوة')&&w.includes('500')&&w.includes('501')),'gap 500..501 detected: '+JSON.stringify(c));
c=C([T(0,600,5),T(500,1000,10)]);ok(c.err.some(w=>w.includes('تداخل')),'overlap is an error');
c=C([T(0,0,5),T(500,1000,10)]);ok(c.err.some(w=>w.includes('آخر شريحة')),'open-ended tier must be last');
c=C([T(0,500,10),T(500,1000,5)]);ok(c.warn.some(w=>w.includes('انكسار')),'break (500 costs more than 501) warned');
c=C([T(0,500,5,'fix'),T(500,1000,5,'k',5)]);ok(!c.warn.some(w=>w.includes('انكسار')),'no false break 5 -> 5');
c=C([T(100,500,5)]);ok(c.warn.some(w=>w.includes('لحد 100')),'uncovered start warned');ok(c.warn.some(w=>w.includes('الأكبر من 500')),'uncovered top warned');
c=C([T(0,500,-1)]);ok(c.err.length>0,'negative value error');c=C([T(0,500,101,'pct')]);ok(c.err.length>0,'pct >100 error');c=C([T(500,400,1)]);ok(c.err.length>0,'to<from error');
c=C([T(1000,0,15),T(0,1000,5)]);ok(c.err.length===0&&c.warn.length===0,'unsorted input is checked sorted');

// ===== 3) أولوية الحساب والفجوة =====
E("S.set={b:500,r:5}");
E("S.ct={'0':{send:[{from:0,to:1000,m:'fix',v:3,rd:0},{from:1000,to:0,m:'k',v:2,rd:1}]},'5':{send:[{from:0,to:500,m:'fix',v:5,rd:0},{from:501,to:2000,m:'k',v:5,rd:5}],recv:[{from:0,to:0,m:'fix',v:4,rd:0}]}}");
const I=(w,t,a,ph)=>E('comInfo('+w+",'"+t+"',"+a+",'"+(ph||'')+"')");
ok(I(5,'send',500).v===5&&I(5,'send',500).src==='tier','wallet tier upper bound inclusive: 500 -> 5');
ok(I(5,'send',502).v===5&&I(5,'send',1250).v===10,'per-1000 tier with round 5');
let g=I(5,'send',500.5);ok(g.src==='gap'&&g.v===E('rule(500.5)'),'gap amount uses base rule, not the last tier: '+JSON.stringify(g));
g=I(5,'send',2500);ok(g.src==='gap'&&g.v===E('rule(2500)'),'above last closed tier -> base rule');
ok(I(5,'recv',123).v===4,'wallet recv tier');
ok(I(6,'send',800).v===3&&I(6,'send',800).txt.includes('كل المحافظ'),'other wallet falls back to all-wallets tiers');
ok(I(6,'send',1500).v===3,'all-wallets per-1000 1500*2/1000=3');
ok(I(6,'recv',800).src==='base'&&I(6,'recv',800).v===E('rule(800)'),'no tiers anywhere -> base rule');
ok(I(5,'send',0).v===0,'zero amount -> 0');
// customer special
E("nav('party')");set('ptn','عميل خاص');set('ptph','01012345678');click('ptadd');const PID=E("S.pt.find(p=>p.name==='عميل خاص').id");
E("PT.sel="+PID+";ptv()");ok($('ptd2').innerHTML.includes('عمولة خاصة'),'special commission row in statement');
$('ptd2').querySelector('[data-psc]').click();set('g_sm','k');set('g_sv','2');set('g_sr','1');set('g_sd','send');click('gok');
ok(E("JSON.stringify(S.pt.find(p=>p.id=="+PID+").sc)")==='{"m":"k","v":2,"rd":1,"d":"send"}','special saved');
g=I(5,'send',1250,'01012345678');ok(g.src==='cust'&&g.v===3,'customer special beats wallet tiers: '+JSON.stringify(g));
ok(I(5,'send',1250,'+201012345678').src==='cust','phone normalisation +20');
ok(I(5,'recv',1250,'01012345678').src==='tier','send-only special not used for recv');
ok(I(5,'send',1250,'01099999999').src==='tier','other phone not matched');
E("S.pt.find(p=>p.id=="+PID+").off=true");ok(I(5,'send',1250,'01012345678').src==='tier','stopped customer ignored');E("S.pt.find(p=>p.id=="+PID+").off=false");

// ===== 4) واجهة الإرسال: تعبئة تلقائية =====
E("nav('send');setMode('send')");$('wal').value='5';ev($('wal'),'change');set('ph','01099999999');set('am','1250');ok($('cm').value==='10','auto tier 1250 -> 10 got '+$('cm').value);ok($('cmh').textContent.includes('شريحة'),'tier hint');
set('ph','01012345678');ok($('cm').value==='3','typing special customer phone -> 3 got '+$('cm').value);ok($('cmh').textContent.includes('عميل خاص'),'customer hint');
set('cm','7');set('am','1300');ok($('cm').value==='7','manual commission kept');
// ===== 5) مين يتحمل الرسوم =====
let cash0=E('S.cash'),w0=E('W(5).bal');set('ph','01099999999');E("delete $('cm').dataset.t");set('am','1000');ok($('cm').value==='5','1000 -> 5');set('fe','2');set('fby','c');ok($('tth').textContent.includes('1,007'),'customer total hint 1007: '+$('tth').textContent);
click('go');ok(say()==='تم تسجيل المعاملة','tx ok '+say());let x=E('JSON.stringify(S.tx[0])');x=JSON.parse(x);
ok(x.fc===2&&x.fee===2&&x.com===5,'fc recorded '+JSON.stringify(x));ok(E('S.cash')===cash0+1007,'cash +1007 (amt+com+fee)');ok(E('W(5).bal')===w0-1002,'wallet -1002');ok(E('txp(S.tx[0])')===5,'profit = commission only');audit('fee on customer');
ok($('fby').value==='s','fee bearer resets to default');
cash0=E('S.cash');E("delete $('cm').dataset.t");set('ph','01099999999');set('am','1000');set('fe','2');click('go');x=JSON.parse(E('JSON.stringify(S.tx[0])'));ok(x.fc===0&&E('S.cash')===cash0+1005&&E('txp(S.tx[0])')===3,'fee on shop: cash +1005, profit 3 '+JSON.stringify(x)+' '+(E('S.cash')-cash0));audit('fee on shop');
// default bearer from settings
E("nav('set')");set('fbd','c');ok(E('S.fbd')==='c','default saved');E("nav('send');setMode('send')");ok($('fby').value==='c','default applied to form');
// deferred + settle with fc
cash0=E('S.cash');E("addTx({t:'send',w:5,phone:'01099999999',amt:500,com:5,fee:1,fb:'c',def:true})");ok(E('S.cash')===cash0,'deferred: no cash yet');audit('deferred fc');
const did=E('S.tx[0].id');E("render()");W.document.querySelector('[data-s="'+did+'"]').click();ok(E('S.cash')===cash0+506,'settle collects amt+com+fee');audit('settle fc');
// delete reverses fc
cash0=E('S.cash');w0=E('W(5).bal');const del=E('S.tx[0]');W.document.querySelector('[data-d="'+did+'"]').click();set('af','غلط');click('aok');ok(E('S.cash')===cash0-506&&E('W(5).bal')===w0+501,'delete reverses cash incl fee');audit('delete fc');
ok(E("auditData().length")===0,'clean');E("var _fc0=S.tx[1].fc;S.tx[1].fc=99");ok(E("auditData().some(s=>s.includes('رسوم على العميل'))"),'audit catches bad fc');E("S.tx[1].fc=_fc0");
// recv ignores fee bearer
E("addTx({t:'recv',w:5,phone:'01099999999',amt:300,com:3,fee:0,fb:'c'})");ok(E('S.tx[0].fc')===0,'recv never has fc');audit('recv');
// old data without fc
E("S.tx.forEach(function(t){if(!t.fc)delete t.fc})");audit('legacy tx without fc');

// ===== 6) الحدود والمتبقي =====
// wallet 6: sd 1000 (200 used before), sm 3000 (500 used before)
ok(E("limLeft(6,'send','d')")===800,'remaining day includes prior usage');ok(E("limLeft(6,'send','m')")===2500,'remaining month');
ok(!E("addTx({t:'send',w:6,phone:'01099999999',amt:801,com:0,fee:0})"),'801 over remaining rejected');ok(say().includes('الحد اليومي')&&say().includes('800'),'toast shows remaining: '+say());
ok(E("addTx({t:'send',w:6,phone:'01099999999',amt:800,com:0,fee:0})")===true,'exactly the remaining is allowed');ok(E("limLeft(6,'send','d')")===0,'remaining 0');
ok(!E("addTx({t:'send',w:6,phone:'01099999999',amt:0.01,com:0,fee:0})"),'0.01 over the limit rejected');
const lid=E('S.tx[0].id');E("render()");W.document.querySelector('[data-d="'+lid+'"]').click();set('af','x');click('aok');ok(E("limLeft(6,'send','d')")===800,'deleted tx frees the limit');
E("W(6).lim.sd=1e6");ok(E("addTx({t:'send',w:6,phone:'01099999999',amt:2500,com:0,fee:0})")===true,'monthly remaining 2500 ok');ok(!E("addTx({t:'send',w:6,phone:'01099999999',amt:1,com:0,fee:0})")&&say().includes('الشهري'),'monthly exhausted');
ok(E("limLeft(6,'recv','d')")===5000,'recv independent');E("W(6).lim.sd=100");ok(E("limLeft(6,'send','d')")===0,'never negative when over');
E("nav('wal');walv()");const wl=$('wlist').innerHTML;ok(wl.includes('المتبقي')&&(wl.match(/المتبقي/g)||[]).length>=8,'wallet cards show 4 remaining each');ok(wl.includes('5,000'),'recv remaining 5000 shown');
E("nav('send')");$('wal').value='5';E('render()');ok($('lim').innerHTML.includes('المتبقي'),'dashboard limits show remaining');audit('limits');

// ===== 7) محرر الشرائح في الإعدادات =====
E("nav('set')");set('ctw','6');set('ctd','send');ok($('ctb').querySelectorAll('tr').length===1&&$('ctb').textContent.includes('مفيش شرائح'),'empty editor for wallet 6');
click('ctrow');click('ctrow');let r=$('ctb').querySelectorAll('tr');ok(r.length===2,'2 rows');
const sv=(i,f,v)=>{const e=$('ctb').querySelector('[data-ci="'+i+'"][data-cf="'+f+'"]');e.value=v;ev(e,'input');ev(e,'change')};
sv(0,'from','0');sv(0,'to','500');sv(0,'v','5');sv(1,'from','501');sv(1,'to','0');sv(1,'m','k');sv(1,'v','5');sv(1,'rd','5');
ok($('ctwarn').textContent.includes('فجوة'),'editor shows gap warning live');click('ctsave');ok(E("S.ct['6'].send.length")===2,'saved with warning');ok(say().includes('تحذير'),'save toast mentions warning');
ok(E("comInfo(6,'send',500.5,'').src")==='gap','gap via editor -> base');
sv(1,'from','400');click('ctsave');ok(E("S.ct['6'].send[1].from")===501,'overlap blocked, nothing saved');ok(say().includes('تداخل'),'overlap toast');
sv(1,'from','500');click('ctsave');ok(E("S.ct['6'].send[1].from")===500&&$('ctwarn').textContent==='','fixed tiers saved, no warnings');ok($('ctex').textContent.includes('500'),'examples shown');
E("nav('send');setMode('send')");$('wal').value='6';ev($('wal'),'change');set('ph','01099999999');set('am','600');ok($('cm').value==='5','editor tiers used in form (600 -> 5)');
E("nav('set')");set('ctw','6');click('ctclr');click('aok');ok(!E("S.ct['6'].send"),'tiers cleared');
// ===== 8) SMS uses tiers =====
E("nav('sms')");$('sms').value=E('SAMP[0]');click('sendsms');ok($('mcm').value==='4','SMS recv 750 uses wallet recv tier (4) got '+$('mcm').value);click('mok');ok(E('S.tx[0].src')==='SMS'&&E('S.tx[0].com')===4,'SMS tx commission');audit('sms');
// persistence
const snap=E('JSON.stringify(S)');E("S=JSON.parse("+JSON.stringify(snap)+");defaults();render()");audit('roundtrip');ok(E("S.fbd")==='c'&&E("S.ct['5'].send.length")===2,'settings persisted');
ok(errs.length===0,'runtime errors '+errs.join('|'));console.log(fail?'COMMISSION FAILED '+fail+'/'+n:'COMMISSION TESTS PASSED ('+n+')');process.exit(fail?1:0)})();
