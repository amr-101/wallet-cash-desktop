// 1.4.3: سجل الأحداث كان بيترسم جوه زرار «دخول» (الاتنين id="lgo")
// الفحص: مفيش id متكرر في أي شاشة، الجدول بيظهر في شاشة السجل، وزرار الدخول فاضي ونضيف بعد الخروج، والدخول لسه شغال
const {JSDOM}=require('jsdom');const fs=require('fs'),path=require('path'),crypto=require('crypto');
const file=path.join(__dirname,'..','app','index.html');
(async()=>{let fail=0,n=0;const ok=(c,m)=>{n++;if(!c){fail++;console.log('FAIL:',m)}};
const html=fs.readFileSync(file,'utf8').replace(/\r\n/g,'\n');const errs=[];
const d=new JSDOM(html,{runScripts:'dangerously',pretendToBeVisual:true,url:'file:///app/index.html',beforeParse(w){Object.defineProperty(w,'crypto',{value:crypto.webcrypto});w.TextEncoder=TextEncoder;w.TextDecoder=TextDecoder;w.addEventListener('error',e=>errs.push(e.message));w.HTMLElement.prototype.scrollIntoView=function(){};w.scrollTo=function(){};w.print=function(){};w.open=function(u){w._opened=u}}});
await new Promise(r=>setTimeout(r,400));const W=d.window,doc=W.document,$=id=>doc.getElementById(id);const ev=(e,t)=>e.dispatchEvent(new W.Event(t,{bubbles:true}));
const E=s=>W.eval(s);const set=(id,v)=>{$(id).value=v;ev($(id),'input');ev($(id),'change')};const click=id=>$(id).click();const wait=ms=>new Promise(r=>setTimeout(r,ms));
const dups=()=>{const c={};[...doc.querySelectorAll('[id]')].forEach(e=>{c[e.id]=(c[e.id]||0)+1});return Object.keys(c).filter(k=>c[k]>1)};
const loginClean=()=>{const b=$('lgo');return b.tagName==='BUTTON'&&b.textContent.trim()==='دخول'&&!b.querySelector('table,tr')};
ok(errs.length===0,'load errors '+errs.join('|'));
// ===== 1) الإصدار =====
const PV=require('../package.json').version;ok(PV==='1.4.3'&&E('APPV')===PV&&E('CHANGELOG[0].v')===PV,'version 1.4.3 everywhere');
ok(E('CHANGELOG[0].items.join(" ")').includes('سجل الأحداث'),'changelog mentions the event log');
// ===== 2) مفيش id متكرر في الصفحة =====
ok(dups().length===0,'duplicate ids on load: '+dups().join(','));
ok($('lgo').closest('#loginbox')!==null,'#lgo is the login button');
ok($('lglist')&&$('lglist').closest('section[aria-labelledby="h-lg"]')!==null,'#lglist lives in the event-log section');
const xb=doc.querySelector('section[aria-labelledby="h-lg"] [data-x]');ok(xb&&xb.getAttribute('data-x')==='lglist','log export points at #lglist');
// ===== 3) أول مرة: إنشاء المدير ثم الشغل =====
set('sn','المدير');set('sp','secret12');set('sp2','secret12');click('sgo');await wait(1500);
E("var _o=document.querySelectorAll('.ov.on');for(var i=0;i<_o.length;i++)_o[i].classList.remove('on')");
ok(E('!!me&&me.role==="admin"'),'admin created and logged in');
E("S.wallets.push({id:5,type:'vf',name:'VF',phone:'01000000000',bal:5000,open:5000,lim:{sd:1e6,rd:1e6,sm:1e7,rm:1e7},u0:{ts:Date.now(),sd:0,rd:0,sm:0,rm:0}});fillW()");
set('sh0','1000');click('shgo');set('shxw','افتتاح');click('shgo');ok(E('!!S.shift'),'shift');
for(let i=0;i<5;i++)E("addTx({t:'send',w:5,phone:'0101234567"+i+"',name:'',amt:"+(100+i)+",com:5,def:false,fee:0})");
E("nav('exp')");set('ed','بوفيه');set('ea','20');click('eadd');
// ===== 4) شاشة السجل بتعرض الجدول في مكانها =====
E("nav('log')");ok(E('cur')==='log','log page');
const cnt=+$('lgc').textContent.split(' ')[0];const rows=$('lglist').querySelectorAll('tbody tr').length;
ok(cnt>=8&&rows===Math.min(cnt,500),'log rows shown in the log screen: '+rows+' of '+cnt);
ok(loginClean(),'login button untouched while the log renders');
set('lga','');set('lgq','بوفيه');ok($('lglist').querySelectorAll('tbody tr').length===+$('lgc').textContent.split(' ')[0]&&+$('lgc').textContent.split(' ')[0]>=1,'search filters the log table');set('lgq','');
// تصدير إكسل بيقرا من #lglist (الصفوف + العنوان)
E("dl=function(n,t){window.__csv=t}");xb.click();
const txt=E('window.__csv')||'';ok(txt.split('\r\n').length===rows+1&&txt.includes('بوفيه'),'export has the log rows ('+(txt?txt.split('\r\n').length:0)+')');
// ===== 5) كل الشاشات والتبويبات: مفيش id متكرر =====
const views=E("Object.keys(PAGES).map(function(k){return [k,(PAGES[k][2]||[]).map(function(t){return t[0]})]})");
let bad=[];for(const [k,tabs] of views){for(const t of (tabs.length?tabs:[null])){if(t)E("ptGo('"+k+"','"+t+"')");else E("nav('"+k+"')");const dd=dups();if(dd.length)bad.push(k+(t?':'+t:'')+'='+dd.join(','))}}
ok(bad.length===0,'duplicate ids in views: '+bad.join(' | '));
// ===== 6) بعد الخروج: شاشة الدخول نضيفة والدخول شغال =====
E("nav('log')");click('hout');ok(doc.body.classList.contains('lo'),'logged out');
ok(loginClean(),'login button has no event-log table after logout');
ok(!$('loginbox').querySelector('table'),'login box shows no table');
set('lu',String(E('S.users[0].id')));set('lp','secret12');click('lgo');await wait(1500);
ok(E('!!me')&&!doc.body.classList.contains('lo'),'login still works');
ok(errs.length===0,'runtime errors '+errs.join('|'));
console.log(fail?'V1.4.3 FAILED '+fail+'/'+n:'V1.4.3 TESTS PASSED '+n+'/'+n);process.exit(fail?1:0)})();
