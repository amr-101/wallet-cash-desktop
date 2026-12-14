// 1.3.9: حماية رسائل SMS — تكرار نفس الرسالة، العميل حوّل مرتين، رسائل مزيفة، رسائل متأخرة (أوفلاين)، مراجعة المدير، المزامنة
// السلسلة كاملة: "موبايل" بيبعت HTTP موقّع لخادم الربط الحقيقي ← البرنامج (jsdom) بيسحب ويقرر ← حالة كل رسالة بترجع للموبايل
const {JSDOM}=require('jsdom');const fs=require('fs'),os=require('os'),path=require('path'),http=require('http'),crypto=require('crypto');
const {createSmsServer,hmac}=require('../sms-server');
const file=path.join(__dirname,'..','app','index.html');
const call=(port,p,body,h)=>new Promise(r=>{const b=JSON.stringify(body||{});const q=http.request({host:'127.0.0.1',port,path:p,method:'POST',headers:Object.assign({'Content-Type':'application/json','Content-Length':Buffer.byteLength(b)},h||{})},res=>{let d='';res.on('data',c=>d+=c);res.on('end',()=>r({s:res.statusCode,j:JSON.parse(d||'{}')}))});q.end(b)});
(async()=>{let fail=0,n=0;const ok=(c,m)=>{n++;if(!c){fail++;console.log('FAIL:',m)}};
// ---- خادم الربط + موبايل وهمي ----
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'smsg-'));const srv=createSmsServer(dir);const port=await srv.listen(18865,'127.0.0.1');
const code=srv.newCode().code;const dv=(await call(port,'/pair',{code,name:'Shop phone'})).j;ok(dv.secret,'paired');
let seq=0;const phone=async(body,from,ts,id)=>{id=id||('m'+(++seq));ts=ts||Date.now();from=from||'VF-Cash';return (await call(port,'/sms',{id,from,body,ts},{'X-Device':dv.id,'X-Sig':hmac(dv.secret,[id,from,ts,body].join('\n'))})).j};
const status=async ids=>{const ts=Date.now();return (await call(port,'/status',{ts,ids},{'X-Device':dv.id,'X-Sig':hmac(dv.secret,'status\n'+ts+'\n'+ids.join(','))})).j.st};
// ---- البرنامج ----
const html=fs.readFileSync(file,'utf8').replace(/\r\n/g,'\n');const errs=[];
const d=new JSDOM(html,{runScripts:'dangerously',pretendToBeVisual:true,url:'file:///app/index.html',beforeParse(w){Object.defineProperty(w,'crypto',{value:crypto.webcrypto});w.addEventListener('error',e=>errs.push(e.message));w.HTMLElement.prototype.scrollIntoView=function(){};w.scrollTo=function(){};w.print=function(){}}});
await new Promise(r=>setTimeout(r,400));const W=d.window,$=id=>W.document.getElementById(id);const ev=(e,t)=>e.dispatchEvent(new W.Event(t,{bubbles:true}));
const E=s=>W.eval(s);const set=(id,v)=>{$(id).value=v;ev($(id),'input');ev($(id),'change')};const click=id=>$(id).click();
const audit=m=>{const a=E('auditData()');ok(a.length===0,'audit after '+m+': '+a.join(' | '))};
E("var _t=toast;toast=function(m){toast.last=m;_t(m)}");const say=()=>E('toast.last')||'';
ok(errs.length===0,'load errors '+errs.join('|'));
W.__srv=srv;E("window.desktop={save:function(){},load:function(){return null},smsPeek:function(){return Promise.resolve(window.__srv.peek())},smsAck:function(i){return Promise.resolve(window.__srv.ack(i))},smsMark:function(l){return Promise.resolve(window.__srv.mark(l))},smsInfo:function(){return Promise.resolve(Object.assign(window.__srv.info(),{ok:true,ips:['127.0.0.1']}))},smsNewCode:function(){return Promise.resolve(window.__srv.newCode())},smsUnpair:function(){return Promise.resolve(true)}};LIC={state:'active',plan:'pro',feat:[],exp:Date.now()+9e9}");
E("S.users=[{id:900,name:'admin',role:'admin',on:true},{id:901,name:'cashier',role:'cashier',on:true,pass:''}];S.nid=1000;S.wallets.push({id:5,type:'vf',name:'VF',phone:'01000000000',bal:7450.5,open:7450.5,lim:{sd:1e6,rd:1e6,sm:1e7,rm:1e7},u0:{ts:Date.now(),sd:0,rd:0,sm:0,rm:0}});fillW();me=S.users[0];enter(me)");
set('sh0','20000');click('shgo');set('shxw','افتتاح');click('shgo');ok(E('!!S.shift'),'shift');E("nav('sms')");
const poll=()=>E('smsPoll()');const txN=()=>E('S.tx.filter(function(x){return !x.del}).length');const st=id=>(srv.state(dv.id+':'+id)||{}).s;
const V1='تم استلام مبلغ 750.00 جنيه من 01012345678؛\nالمسجل بإسم SAMY HASSAN\nعلى رقم محفظتك 01000000000 بتاريخ 10:15 26-11-14.\nرصيدك الحالي: 8200.50 جنيه\nرقم العملية: 020000000001';
const vf=(amt,ph,bal,ref,wn)=>'تم استلام مبلغ '+amt+' جنيه من '+ph+'؛\nعلى رقم محفظتك '+(wn||'01000000000')+' بتاريخ 10:15 26-11-14.\nرصيدك الحالي: '+bal+' جنيه\nرقم العملية: '+ref;

// ===== 1) رسالة سليمة لحظية: عداد تلقائي + تسجيل + حالة "done" للموبايل =====
await phone(V1,'VF-Cash',Date.now(),'a1');await poll();
ok($('ov').classList.contains('on'),'live modal opened');ok(E('!!timer'),'clean live message -> auto countdown running');ok($('mwarn').textContent==='','no warnings: '+$('mwarn').textContent);
ok($('msrc').textContent.includes('VF-Cash'),'source shown');click('mok');ok(txN()===1&&E('S.tx[0].smsfp')==='R:020000000001','tx added with fingerprint');ok(st('a1')==='done','phone sees done');
ok(E('S.tx[0].bts')>0&&E('S.tx[0].ssrc')==='link','bank time + source stored');ok(E('S.tx[0].sb')===8200.5,'1.3.8 balance-from-SMS still recorded (pend kept during addTx)');audit('live');

// ===== 2) نفس الرسالة اتبعتت تاني (id جديد من الموبايل) → مكررة ومتتضافش =====
await phone(V1,'VF-Cash',Date.now(),'a1-again');await poll();ok(txN()===1,'resent SMS not added');ok(!$('ov').classList.contains('on'),'no modal for dup');ok(st('a1-again')==='dup','phone sees dup');
ok(E("S.sms[0].st")==='dup'&&E("S.sms[0].note").includes('020000000001')||E("S.sms[0].note").includes('قبل كده'),'inbox dup note');
// replay بنفس الـid → الخادم بيقول dup ومبيدخلهاش الطابور
const rp=await phone(V1,'VF-Cash',Date.now(),'a1');ok(rp.dup===true&&srv.peek().length===0,'server replay dedupe');
// لصق نفس الرسالة يدوي
$('sms').value=V1;click('sendsms');ok(txN()===1&&say().includes('قبل كده'),'pasted duplicate blocked: '+say());
// نفس العملية لكن مسافات/أرقام عربي مختلفة (مفيش رقم عملية) → البصمة من الوقت والرصيد
const NR='تم استلام مبلغ 120 جنيه من 01011111111 بتاريخ 11:00 26-11-14. رصيدك الحالي: 8320.50 جنيه';
await phone(NR,'VF-Cash',Date.now(),'nr1');await poll();click('mok');ok(txN()===2,'no-ref message added');
await phone(NR.replace('120','١٢٠').replace(/ /g,'  '),'VF-Cash',Date.now(),'nr2');await poll();ok(txN()===2&&st('nr2')==='dup','same op, different spacing/arabic digits -> dup');audit('dups');

// ===== 3) العميل حوّل مرتين فعلًا (رقم عملية مختلف) → الاتنين يتضافوا + تنبيه =====
await phone(vf(750,'01012345678','9070.50','020000000002'),'VF-Cash',Date.now(),'tw');await poll();
ok($('ov').classList.contains('on'),'second genuine transfer opens modal');ok($('mwarn').textContent.includes('مرتين'),'twice info shown');ok(E('!!timer'),'twice is info only: countdown still runs');click('mok');ok(txN()===3,'both genuine transfers added');ok(st('tw')==='done','tw done');audit('twice');

// ===== 4) رسالة مزيفة من رقم موبايل عادي → للمراجعة ومتتسجلش =====
await phone(vf(5000,'01022222222','14070.50','020000000003'),'+201099998888',Date.now(),'fk');await poll();
ok(!$('ov').classList.contains('on'),'fake does not open cashier modal');ok(txN()===3,'fake not added');ok(E('S.smsq.length')===1&&E("S.smsq[0].flags.some(function(f){return f.k==='fake'})"),'fake held with flag');ok(st('fk')==='held','phone sees held');
// رقم محفظة مش بتاعنا
await phone(vf(200,'01033333333','9270.50','020000000004','01099999999'),'VF-Cash',Date.now(),'wn');await poll();ok(E("S.smsq.some(function(m){return m.flags.some(function(f){return f.k==='wn'})})"),'foreign wallet number held');
// وقت في المستقبل
await phone(vf(10,'01033333333','9280.50','020000000005'),'VF-Cash',Date.now()+3600e3,'fu');await poll();ok(E("S.smsq.some(function(m){return m.flags.some(function(f){return f.k==='fut'})})"),'future time held');
E("rvClose()");

// ===== 5) انقطاع: رسايل متأخرة + عملية اتسجلت يدوي في نفس الوقت =====
E("nav('send')");ok(E("addTx({t:'recv',w:5,phone:'01155555555',name:'',amt:300,com:3,src:'يدوي'})")===true,'manual op entered while offline');const manId=E('S.tx[0].id');
const old=Date.now()-40*60e3;
await phone(vf(300,'01155555555','9370.50','020000000006'),'VF-Cash',old,'L1');await phone(vf(400,'01166666666','9770.50','020000000007'),'VF-Cash',old+60e3,'L2');await phone(vf(250,'01177777777','10020.50','020000000008'),'VF-Cash',old+120e3,'L3');
await poll();ok(!$('ov').classList.contains('on'),'late messages never auto-open the cashier modal');ok(E('S.smsq.length')===6,'late batch held: '+E('S.smsq.length'));
ok(['L1','L2','L3'].every(i=>st(i)==='held'),'phone sees held for late');ok(E('alerts(),document.getElementById("alerts").textContent').includes('مستنية مراجعة المدير'),'alert for pending review');
E('rvOpen()');ok($('rvmod').classList.contains('on'),'review screen opened');ok($('rvh').textContent.includes('متأخر'),'review header mentions late');
const sel=()=>E('JSON.stringify(RV.sel)');const S0=JSON.parse(sel()),lid=k=>E("S.smsq.filter(function(m){return m.sid==='"+dv.id+":"+k+"'})[0].lid");
ok(S0[lid('L1')]===false,'manual-matched row unchecked by default');ok(S0[lid('L2')]===true&&S0[lid('L3')]===true,'clean late rows checked');ok(S0[lid('fk')]===false&&S0[lid('wn')]===false&&S0[lid('fu')]===false,'suspicious rows unchecked');
ok($('rvb').textContent.includes('#'+manId),'review shows matched manual op');
// المدير يشيل L3 كمان ويضيف المحدد (L2 بس)
const cb=W.document.querySelector('[data-rq="'+lid('L3')+'"]');cb.checked=false;ev(cb,'change');ok($('rvsel').textContent.includes('(1)'),'selected count 1');
const before=txN();click('rvsel');ok(txN()===before+1,'only selected added');ok(E('S.smsq.length')===0,'queue cleared');ok(!$('rvmod').classList.contains('on'),'review closed');
ok(st('L2')==='done'&&st('L1')==='linked'&&st('L3')==='rej'&&st('fk')==='rej','phone states done/linked/rej');
ok(E('S.tx.filter(function(x){return x.id=='+manId+'})[0].smsfp')==='R:020000000006','manual op linked to SMS (no double count)');ok(E("S.tx[0].late")===1&&E("S.tx[0].rvb")==='admin','late tx marked + reviewer');audit('review selected');
// نفس الرسالة اللي اترفضت توصل تاني → مكررة
await phone(vf(250,'01177777777','10020.50','020000000008'),'VF-Cash',Date.now(),'L3b');await poll();ok(st('L3b')==='dup','rejected op resent -> dup');

// ===== 6) أضف الكل (مع تأكيد لو فيه مشكوك) / ماتضفش حاجة =====
await phone(vf(100,'01188888888','0','020000000010'),'VF-Cash',old,'A1');await phone(vf(50,'01188888888','0','020000000011'),'+201000000099',old,'A2');await poll();E('rvOpen()');
const b2=txN();click('rvall');ok($('askm').classList.contains('on'),'add-all with suspicious asks confirmation');click('aok');ok(txN()===b2+2&&E('S.smsq.length')===0,'add all added both');audit('add all');
await phone(vf(60,'01188888888','0','020000000012'),'VF-Cash',old,'N1');await poll();E('rvOpen()');const b3=txN();click('rvnone');click('aok');ok(txN()===b3&&E('S.smsq.length')===0&&st('N1')==='rej','add none');

// ===== 7) الكاشير لغى رسالة لحظية → متضيعش، بتروح للمدير =====
await phone(vf(70,'01199999999','0','020000000013'),'VF-Cash',Date.now(),'C1');await poll();ok($('ov').classList.contains('on'),'modal');click('mcancel');ok(E('S.smsq.length')===1&&st('C1')==='held','cancelled live message kept for manager');
E("rvApply([],'test')");
// ===== 8) البرنامج اتقفل والرسالة مفتوحة → ترجع للمراجعة =====
await phone(vf(80,'01199999999','0','020000000014'),'VF-Cash',Date.now(),'K1');await poll();ok(E('!!S.smsLive'),'live message persisted');
const snap=E('JSON.stringify(S)');E("close();S=JSON.parse("+JSON.stringify(snap)+");defaults()");ok(E('S.smsq.length')===1&&E("S.smsq[0].flags.some(function(f){return f.k==='crash'})"),'crash recovery -> review queue');E("rvApply([],'test')");
// ===== 9) رسالة ملصوقة: مفيش عداد تلقائي =====
$('sms').value=vf(90,'01011112222','0','020000000015');click('sendsms');ok($('ov').classList.contains('on')&&!E('!!timer'),'paste needs manual confirm');ok($('mwarn').textContent.includes('ملصوقة'),'paste warning');click('mcancel');ok(E('S.smsq.length')===0,'paste cancel not queued');
// ===== 10) الكاشير (مش مدير) مايقدرش يراجع =====
E("me=S.users[1]");await phone(vf(30,'01011113333','0','020000000016'),'+201011113333',Date.now(),'X1');await poll();ok(E('S.smsq.length')===1,'held for cashier');E('rvOpen()');ok(!$('rvmod').classList.contains('on')&&say().includes('للمدير'),'cashier cannot review');E("me=S.users[0]");E("rvApply([],'test')");
// ===== 11) المزامنة + حالة الموبايل =====
let ts=Date.now();ok((await call(port,'/ping',{ts,q:3,old:ts-600e3},{'X-Device':dv.id,'X-Sig':hmac(dv.secret,['ping',ts,3,ts-600e3].join('\n'))})).s===200,'ping with queue size');
ok((await call(port,'/ping',{ts,q:9,old:0},{'X-Device':dv.id,'X-Sig':hmac(dv.secret,'ping\n'+ts)})).s===401,'q must be signed');
await E('smsSync()');ok($('smsst').textContent.includes('3 رسالة لسه ماوصلتش'),'sync shows phone backlog: '+$('smsst').textContent);ok(E('alerts(),document.getElementById("alerts").textContent').includes('لسه ماوصلتش'),'alert for phone backlog');
const S2=await status(['a1','a1-again','fk','L1','zzz']);ok(S2.a1==='done'&&S2['a1-again']==='dup'&&S2.fk==='rej'&&S2.L1==='linked'&&S2.zzz==='none','phone /status query');
ts=Date.now();ok((await call(port,'/status',{ts,ids:['a1']},{'X-Device':dv.id,'X-Sig':'00'})).s===401,'status needs signature');
// ===== 12) فحص السلامة: نفس الرسالة في عمليتين =====
E("S.tx[1].smsfp=S.tx[0].smsfp=S.tx[0].smsfp||'R:x'");ok(E('auditData()').some(x=>x.includes('عمليتين')),'audit catches one SMS in two ops');
srv.close();ok(errs.length===0,'runtime errors '+errs.join('|'));console.log(fail?'SMS GUARD FAILED '+fail+'/'+n:'SMS GUARD TESTS PASSED ('+n+')');process.exit(fail?1:0)})();
