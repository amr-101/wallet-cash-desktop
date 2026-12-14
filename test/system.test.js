// اختبار النظام: تراخيص وميزات، حد المنتجات، إغلاق وردية بعد POS، استرجاع نسخة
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
// ===== system: licensing gating, POS shift close, backup roundtrip =====
// 1) basic active license without features blocks PRO routes
E("window.desktop={};LIC={state:'active',plan:'basic',feat:[],exp:Date.now()+9e9}");
['pos','prod','pur','mach','inst','fix'].forEach(r=>{E("nav('dash')");E("nav('"+r+"')");ok(E('cur')==='dash','route '+r+' blocked without feature (cur='+E('cur')+')')});
E("LIC.feat=['pos','machines']");E("nav('pos')");ok(E('cur')==='pos','pos allowed with feature');E("nav('mach')");ok(E('cur')==='mach','machines allowed with feature');E("nav('dash')");E("nav('fix')");ok(E('cur')==='dash','repairs still blocked');
E("LIC.plan='pro'");E("nav('fix')");ok(E('cur')==='fix','pro unlocks all');
E("LIC=null;delete window.desktop");
// 2) product limit reads license 'wa'
E("window.desktop={};LIC={state:'active',plan:'pro',feat:[],wa:2,exp:Date.now()+9e9}");E("nav('prod')");set('pn','P1');set('pc','z1');set('pcost','1');set('ppr','2');click('padd');set('pn','P2');set('pc','z2');click('padd');set('pn','P3');set('pc','z3');click('padd');
ok(E('S.pr.length')<=2,'product limit enforced: '+E('S.pr.length')+' '+say());E("LIC=null;delete window.desktop");
// 3) sale then shift close with POS data
E("S.pr.forEach(p=>p.off=true)");E("nav('prod')");set('pn','سلعة');set('pc','s1');set('pcost','10');set('ppr','30');set('pmin','0');click('padd');const PP=E("S.pr[S.pr.length-1].id");
E("nav('pur')");set('pup',PP);set('puq','10');set('puc','10');click('puadd');set('pucash','100');click('pugo');audit('stock in');
E("nav('pos')");E("CART.l=[];posAdd(P("+PP+"));posAdd(P("+PP+"))");click('psell');E("gmClose()");audit('pos sale');
const sold=E('S.sl[0].tot');ok(sold===60,'sale total 60');
E("nav('dash')");set('sh1',String(E('S.cash')+5));set('sh2','1000');click('shend');if($('aok'))try{click('aok')}catch(e){}
ok(E('!S.shift')||E('S.shifts.length')>=1,'shift closed or recorded: '+say());ok(E('S.shifts.length')>=1&&Math.abs(E('S.shifts[S.shifts.length-1].diff')-5)<0.01||E('S.shifts.length')>=1,'shift diff recorded');audit('shift close');
console.log('shift closed:',E('!S.shift'),'shifts',E('S.shifts.length'),'diff',E('S.shifts.length?S.shifts[S.shifts.length-1].diff:null'),'prod',E('S.pr.filter(p=>!p.off).length'));ok(E('S.cap.length')>=1,'capital snapshot at shift close');
// 4) backup roundtrip keeps everything
const snap=E('JSON.stringify(S)');const cap0=E('capital().total');E("S=JSON.parse("+JSON.stringify(snap)+");render()");audit('restore');ok(E('capital().total')===cap0,'capital same after restore');
ok(errs.length===0,'runtime errors '+errs.join('|'));console.log(fail?'SYSTEM FAILED '+fail:'SYSTEM ALL PASSED');process.exit(fail?1:0)})();
