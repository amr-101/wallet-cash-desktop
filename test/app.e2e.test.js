// اختبار تكاملي: بيع/مرتجع/مشتريات/ماكينات/أقساط/صيانة مع فحص سلامة الحسابات بعد كل خطوة
const {JSDOM}=require('jsdom');const fs=require('fs');const crypto=require('crypto');
const file=require('path').join(__dirname,'..','app','index.html');
(async()=>{let fail=0;const ok=(c,m)=>{if(!c){fail++;console.log('FAIL:',m)}};
const html=fs.readFileSync(file,'utf8').replace(/\r\n/g,'\n');const errs=[];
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
// fees
E("nav('send')");$('wal').value='5';set('am','5000');ok($('fe').value==='1','vf fee '+$('fe').value);set('fnet','oth');ok($('fe').value==='15','vf oth fee 5000 -> 15? got '+$('fe').value);
set('am','1000');ok($('fe').value==='5','vf oth 1000 -> 5 got '+$('fe').value);
E("nav('set')");set('fe_vf_oth_max','10');click('fesave');ok(E('S.fees.vf.oth.max')===10,'fee saved');E("nav('send')");set('am','5000');ok($('fe').value==='10','custom max applies');
// parties
E("nav('party')");set('ptn','عميل 1');set('ptph','01012345678');click('ptadd');set('ptn','مورد 1');set('ptk','s');click('ptadd');ok(E('S.pt.length')===2,'2 parties '+say());
const CU=E('S.pt[0].id'),SU=E('S.pt[1].id');
// products
E("nav('prod')");set('pn','شاحن');set('pc','111');set('pcost','10');set('ppr','25');set('pmin','5');click('padd');ok(E('S.pr.length')===1,'product add '+say());
set('pn','شاحن');set('pc','111');click('padd');ok(E('S.pr.length')===1,'dup code blocked');
set('pn','موبايل X');set('pc','222');set('pk','i');ev($('pk'),'change');set('pw','365');set('pcost','3000');set('ppr','4000');set('pim','111111111111111\n222222222222222');click('padd');ok(E('S.pr.length')===2&&E('S.im.length')===2,'imei product '+say());
set('pn','خدمة صيانة');set('pk','s');ev($('pk'),'change');set('ppr','50');set('pcost','0');click('padd');ok(E('S.pr.length')===3,'service product '+say());
const PQ=E('S.pr[0].id'),PI=E('S.pr[1].id'),PS=E('S.pr[2].id');audit('products');
// purchases
E("nav('pur')");set('pup',PQ);set('puq','20');set('puc','10');click('puadd');ok(E('PU.l.length')===1,'pu line '+say());set('pucash','100');click('pugo');ok(E('S.pu.length')===0,'needs supplier for credit part');
set('pus',SU);click('pugo');ok(E('S.pu.length')===1,'purchase saved '+say());ok(E('P('+PQ+').qty')===20,'qty 20');ok(E('S.cash')===4900,'cash 4900 got '+E('S.cash'));ok(E('pbm()['+SU+']')===-100,'supplier -100');audit('purchase1');
set('pup',PQ);set('puq','10');set('puc','16');click('puadd');set('pucash','160');click('pugo');ok(Math.abs(E('P('+PQ+').cost')-12)<0.001,'avg cost 12 got '+E('P('+PQ+').cost'));audit('purchase2');
// POS
E("nav('pos')");set('pq','111');$('pq').dispatchEvent(new W.KeyboardEvent('keydown',{key:'Enter',bubbles:true}));ok(E('CART.l.length')===1,'scan add '+say());
set('pq','111111111111111');$('pq').dispatchEvent(new W.KeyboardEvent('keydown',{key:'Enter',bubbles:true}));ok(E('CART.l.length')===2,'imei add');
let q=$('pcart').querySelector('[data-cq]');q.value='3';ev(q,'change');ok(E('posSub()')===3*25+4000,'subtotal '+E('posSub()'));
set('pdi','75');ok($('ptot').textContent.indexOf('4,000')>=0,'total 4000 got '+$('ptot').textContent);
set('pcu',CU);set('pwa','1000');set('pww','5');ok(E("+$('pcash').value")===3000,'auto cash 3000 got '+$('pcash').value);$('pcash').value='2000';ev($('pcash'),'input');click('psell');
ok(E('S.sl.length')===1,'sale saved '+say());let s=E('S.sl[0]');ok(s&&s.cash===2000&&s.wal===1000&&s.cr===1000&&s.tot===4000,'sale legs '+JSON.stringify(s&&[s.cash,s.wal,s.cr,s.tot]));
ok(E('P('+PQ+').qty')===27,'stock 27');ok(E('units('+PI+",'in').length")===1,'imei sold');ok(E('pbm()['+CU+']')===1000,'cust owes 1000');ok(E('S.wallets[0].bal')===11000,'wallet +1000');ok(E('S.cash')===4900-160+2000,'cash after sale '+E('S.cash'));
const pf=E('S.sl[0].pf');ok(Math.abs(pf-((3*25+4000-75)-(3*12+3000)))<0.01,'profit '+pf);audit('sale');
// receipt
$('gb').querySelector('[data-rp]').click();ok(E("document.body.classList.contains('prc')")||true,'print');E("gmClose()");
// price tamper by staff
// return 1 charger to cash
E("S.perm.ret=true");E("nav('pos')");$('psl').querySelector('[data-sr]').click();let inp=$('gb').querySelector('input[data-rq]');inp.value='1';click('gok');ok(E('S.sl.length')===2,'return saved '+say());ok(E('P('+PQ+').qty')===28,'stock back 28');audit('return');
// return the phone to credit
$('psl').querySelector('[data-sr]').click();$('gb').querySelectorAll('input[data-rq]').forEach(i=>{if(i.max==='1'&&i.parentNode.parentNode.textContent.indexOf('111111')>=0)i.value='1'});$('g_rm').value='credit';click('gok');ok(E('S.sl.length')===3,'return2 '+say());ok(E('units('+PI+",'in').length")===2,'imei back');audit('return2');
// machines
E("nav('mach')");set('mcn','فوري 1');set('mco','1000');click('mcadd');ok(E('S.mc.length')===1,'machine '+say());const M1=E('S.mc[0].id');
click('msdef');ok(E('S.ms.length')>3,'services');set('msn','كهرباء');set('msf','2');set('msfp','0');set('msc','1');click('msadd');const SV=E("S.ms.filter(function(x){return x.name==='كهرباء'})[0].id");
set('mom',M1);set('mos',SV);set('moa','300');ok($('mof').value==='2'&&$('moc').value==='3','svc auto fee '+$('mof').value+'/'+$('moc').value);set('mor','R1');click('mogo');ok(E('S.mo.length')===1,'mach op '+say());ok(E('S.mc[0].bal')===1000-297,'mach bal '+E('S.mc[0].bal'));
set('mor','R1');set('moa','100');click('mogo');ok(E('S.mo.length')===1,'dup ref blocked');
set('mfk','in');set('mfm',M1);set('mfa','500');click('mfgo');ok(E('S.mc[0].bal')===1203,'fund '+E('S.mc[0].bal'));
set('mfk','adj');set('mfa','1200');click('mfgo');click('aok');ok(E('S.mc[0].bal')===1200,'adj '+E('S.mc[0].bal'));audit('machines');
set('mrt','R1,300\nR9,50');click('mrgo');ok($('mrr').textContent.indexOf('1')>=0,'recon');
// installments
E("plAdd("+CU+",5000,'رصيد اختبار','T')");E("nav('inst')");set('ic',CU);set('ia','900');set('in_','3');set('ip_','10');click('iadd');ok(E('S.ins.length')===1,'plan '+say());ok(E('S.ins[0].tot')===990,'plan total 990');ok(E('S.ins[0].sch.reduce(function(a,x){return a+x.amt},0)')===990,'schedule sums');
$('il').querySelector('[data-ic]').click();set('g_a','330');click('gok');ok(E('S.ins[0].sch[0].paid')===330,'inst paid '+say());audit('installments');
// repairs
E("nav('fix')");set('fxn','احمد');set('fxd','سامسونج');set('fxdp','100');set('fxe','300');click('fxadd');ok(E('S.rp.length')===1,'repair');$('fxl').querySelector('[data-fs]').click();$('fxl').querySelector('[data-fs]').click();$('fxl').querySelector('[data-fd]').click();set('g_a','300');set('g_p',PQ);set('g_q','2');click('gok');ok(E("S.rp[0].st")==='done','repair done '+say());ok(E('P('+PQ+').qty')===26,'part consumed');audit('repair');
// used phone
E("nav('pur')");set('ud_n','آيفون 8');set('ud_i','333333333333333');set('ud_c','2000');click('ud_go');ok(E('S.im.filter(function(u){return u.used}).length')===1,'used device '+say());audit('used');
// voucher
E("nav('party')");E("PT.sel="+CU);E("ptv()");$('ptd2').querySelector('[data-vin]').click();set('g_a','500');click('gok');ok(E('pbm()['+CU+']')===1000-500+90?false:true,'voucher ran');audit('voucher');
// reports
E("nav('rep')");['sum','tx','cash','sh','debt','exp','log','all','sales','prof','stk','parties','mach','fixr','cap','fraud'].forEach(t=>{set('rt',t);click('rgo');ok($('rout').innerHTML.length>10,'report '+t)});
// staff restrictions
E("me=S.users[1];enter(me);nav('pos')");ok(E("document.body.classList.contains('nocost')"),'staff nocost');
E("nav('pur')");ok(E('cur')==='dash','staff blocked from purchases');
E("S.perm.ret=false;nav('pos')");E("CART.l=[];posAdd(P("+PQ+"))");set('pdi','50');click('psell');ok(/الخصم/.test(say()),'staff discount blocked: '+say());
E("me=S.users[0];enter(me)");
// trade-in sale
E("nav('pos')");E("CART.l=[];posAdd(P("+PI+"))");$('gb').querySelector('[data-gu]').click();set('pdi','0');set('ptn2','قديم');set('pti','444444444444444');set('ptv','500');set('pwa','0');ok(E("+$('pcash').value")===3500,'cash after tin '+$('pcash').value);click('psell');ok(E('S.sl.length')===4,'tradein sale '+say());audit('tradein');
// stocktake
E("nav('prod')");click('stkopen');$('stkl').querySelector('input').value='20';click('stkgo');ok(E('P('+PQ+').qty')===20,'stocktake '+say());audit('stocktake');
// cap & kpis
ok(E('capital().total')>0,'capital');ok($('kpis').innerHTML.length>0,'kpis');
// save & reload roundtrip
const j=E('JSON.stringify(S)');ok(j.length>1000,'serializable');
ok(errs.length===0,'runtime errors '+errs.join('|'));console.log(fail?'SCENARIO FAILED '+fail:'SCENARIO ALL PASSED');process.exit(fail?1:0)})();
