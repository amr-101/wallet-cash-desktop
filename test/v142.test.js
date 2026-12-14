// 1.4.2: استرجاع رسايل فاتت من صندوق وارد الموبايل وإرسالها يدوي (أندرويد 1.2.0)
// السلسلة: "موبايل" بيبعت رسالة مسترجعة (man=1، موقّعة) لخادم الربط الحقيقي ← البرنامج (jsdom) بيمنع المكرر ويحطها في مراجعة المدير ← حالتها بترجع للموبايل
const {JSDOM}=require('jsdom');const fs=require('fs'),os=require('os'),path=require('path'),http=require('http'),crypto=require('crypto');
const {createSmsServer,hmac}=require('../sms-server');
const file=path.join(__dirname,'..','app','index.html');
const call=(port,p,body,h)=>new Promise(r=>{const b=JSON.stringify(body||{});const q=http.request({host:'127.0.0.1',port,path:p,method:'POST',headers:Object.assign({'Content-Type':'application/json','Content-Length':Buffer.byteLength(b)},h||{})},res=>{let d='';res.on('data',c=>d+=c);res.on('end',()=>r({s:res.statusCode,j:JSON.parse(d||'{}')}))});q.end(b)});
(async()=>{let fail=0,n=0;const ok=(c,m)=>{n++;if(!c){fail++;console.log('FAIL:',m)}};
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'v142-'));const srv=createSmsServer(dir);const port=await srv.listen(18942,'127.0.0.1');
const code=srv.newCode().code;const dv=(await call(port,'/pair',{code,name:'Shop phone'})).j;ok(dv.secret,'paired');
// الموبايل: نفس توقيع Sync.kt (السطر الأخير "man" للرسايل المسترجعة)
const sig=(id,from,ts,body,man)=>hmac(dv.secret,[id,from,ts,body].concat(man?['man']:[]).join('\n'));
const phone=async(body,from,ts,id,man)=>{const o={id,from,body,ts};if(man)o.man=1;return (await call(port,'/sms',o,{'X-Device':dv.id,'X-Sig':sig(id,from,ts,body,man)}))};
const html=fs.readFileSync(file,'utf8').replace(/\r\n/g,'\n');const errs=[];
const d=new JSDOM(html,{runScripts:'dangerously',pretendToBeVisual:true,url:'file:///app/index.html',beforeParse(w){Object.defineProperty(w,'crypto',{value:crypto.webcrypto});w.addEventListener('error',e=>errs.push(e.message));w.HTMLElement.prototype.scrollIntoView=function(){};w.scrollTo=function(){};w.print=function(){}}});
await new Promise(r=>setTimeout(r,400));const W=d.window,$=id=>W.document.getElementById(id);const ev=(e,t)=>e.dispatchEvent(new W.Event(t,{bubbles:true}));
const E=s=>W.eval(s);const set=(id,v)=>{$(id).value=v;ev($(id),'input');ev($(id),'change')};const click=id=>$(id).click();
const audit=m=>{const a=E('auditData()');ok(a.length===0,'audit after '+m+': '+a.join(' | '))};
ok(errs.length===0,'load errors '+errs.join('|'));
W.__srv=srv;E("window.desktop={save:function(){},load:function(){return null},smsPeek:function(){return Promise.resolve(window.__srv.peek())},smsAck:function(i){return Promise.resolve(window.__srv.ack(i))},smsMark:function(l){return Promise.resolve(window.__srv.mark(l))},smsInfo:function(){return Promise.resolve(Object.assign(window.__srv.info(),{ok:true,ips:['127.0.0.1']}))},smsNewCode:function(){return Promise.resolve(window.__srv.newCode())},smsUnpair:function(){return Promise.resolve(true)}};LIC={state:'active',plan:'pro',feat:[],exp:Date.now()+9e9}");
E("S.users=[{id:900,name:'admin',role:'admin',on:true}];S.nid=1000;S.wallets.push({id:5,type:'vf',name:'VF',phone:'01000000000',bal:7450.5,open:7450.5,lim:{sd:1e6,rd:1e6,sm:1e7,rm:1e7},u0:{ts:Date.now(),sd:0,rd:0,sm:0,rm:0}});fillW();me=S.users[0];enter(me)");
set('sh0','20000');click('shgo');set('shxw','افتتاح');click('shgo');ok(E('!!S.shift'),'shift');E("nav('sms')");E("rvClose&&rvClose()");
const poll=()=>E('smsPoll()');const txN=()=>E('S.tx.filter(function(x){return !x.del}).length');const st=id=>(srv.state(dv.id+':'+id)||{}).s;const q=()=>E('S.smsq.length');
const vf=(amt,ph,bal,ref)=>'تم استلام مبلغ '+amt+' جنيه من '+ph+'؛\nعلى رقم محفظتك 01000000000 بتاريخ 10:15 26-12-14.\nرصيدك الحالي: '+bal+' جنيه\nرقم العملية: '+ref;

// ===== 1) الإصدار =====
const PV=require('../package.json').version;ok(E('APPV')===PV&&E('CHANGELOG[0].v')===PV,'version '+PV+' everywhere');ok(E('CHANGELOG.filter(c=>c.v==="1.4.2").map(c=>c.items.join(" ")).join("")').includes('استرجاع'),'1.4.2 changelog mentions recovery');

// ===== 2) التوقيع بيغطي علامة «مسترجعة» =====
const B0=vf(10,'01010000000','7460.50','020000000900'),t0=Date.now();
ok((await call(port,'/sms',{id:'t1',from:'VF-Cash',body:B0,ts:t0,man:1},{'X-Device':dv.id,'X-Sig':sig('t1','VF-Cash',t0,B0,false)})).s===401,'man flag added to an old-style signature -> rejected');
ok((await call(port,'/sms',{id:'t2',from:'VF-Cash',body:B0,ts:t0},{'X-Device':dv.id,'X-Sig':sig('t2','VF-Cash',t0,B0,true)})).s===401,'man flag stripped from a recovered message -> rejected');
ok(srv.peek().length===0,'tampered messages never queued');

// ===== 3) رسالة مسترجعة سليمة (لسه طازة) → متتسجلش لوحدها، تروح للمدير =====
const R1=vf(750,'01012345678','8200.50','020000000901');const r1=await phone(R1,'VF-Cash',Date.now()-2*60e3,'r1',true);
ok(r1.s===200&&r1.j.dup===false,'recovered message accepted');ok(srv.peek()[0].man===1,'server keeps the recovered flag');
await poll();ok(!$('ov').classList.contains('on'),'recovered message never opens the cashier auto-modal');ok(q()===1&&E("S.smsq[0].man===1&&S.smsq[0].flags.some(function(f){return f.k==='rcv'})"),'held for manager with recovered flag');
ok(st('r1')==='held','phone sees held');ok(txN()===0,'nothing added yet');
ok($('inbox').textContent.includes('مسترجعة'),'inbox shows recovered tag');
E('rvOpen()');ok($('rvmod').classList.contains('on'),'review opened');ok($('rvb').textContent.includes('مسترجعة'),'review row shows recovered');
const lid=k=>E("S.smsq.filter(function(m){return m.sid==='"+dv.id+":"+k+"'})[0].lid");ok(JSON.parse(E('JSON.stringify(RV.sel)'))[lid('r1')]===true,'clean recovered row pre-selected');
click('rvsel');ok(txN()===1&&q()===0,'manager added it');ok(st('r1')==='done','phone sees done');ok(E('S.tx[0].smsfp')==='R:020000000901'&&E('S.tx[0].ssrc')==='link','tx carries SMS fingerprint');audit('recovered added');

// ===== 4) نفس الرسالة اتسجلت تلقائي قبل كده، والموبايل استرجعها بـ id مختلف (date_sent مختلف) → مكررة =====
const A1=vf(300,'01011111111','8500.50','020000000902');await phone(A1,'VF-Cash',Date.now(),'auto1');await poll();ok($('ov').classList.contains('on'),'live message opens');click('mok');ok(txN()===2,'live recorded');
const r2=await phone(A1,'VF-Cash',Date.now()-1000,'rec-auto1',true);ok(r2.s===200,'resend accepted by server');await poll();
ok(txN()===2&&q()===0,'recovered duplicate not added and not queued');ok(st('rec-auto1')==='dup','phone sees dup');audit('dup');
// نفس الـid بالظبط اتبعت قبل كده → الخادم بيرفض التكرار ويرجّع الحالة على طول
const r3=await phone(A1,'VF-Cash',Date.now(),'auto1',true);ok(r3.s===200&&r3.j.dup===true&&r3.j.s==='done'&&srv.peek().length===0,'same id resent manually -> server dup with known state');

// ===== 5) رسايل قديمة (الموبايل كان مقفول) + عملية اتسجلت يدوي على الكمبيوتر وقتها =====
E("nav('send')");ok(E("addTx({t:'recv',w:5,phone:'01155555555',name:'',amt:200,com:2,src:'يدوي'})")===true,'manual op while phone was off');const manId=E('S.tx[0].id');E("nav('sms')");
const old=Date.now()-45*60e3; // الموبايل كان مقفول، والكاشير سجّلها يدوي وقتها
await phone(vf(200,'01155555555','8700.50','020000000903'),'VF-Cash',old,'o1',true);await phone(vf(150,'01166666666','8850.50','020000000904'),'VF-Cash',old+60e3,'o2',true);
await poll();ok(q()===2,'old recovered messages held');ok(E("S.smsq.every(function(m){return m.flags.some(function(f){return f.k==='late'})&&m.flags.some(function(f){return f.k==='rcv'})})"),'flags: late + recovered');
E('rvOpen()');const S5=JSON.parse(E('JSON.stringify(RV.sel)'));ok(S5[lid('o1')]===false&&S5[lid('o2')]===true,'matched-manual row unchecked, clean one checked');
click('rvsel');ok(st('o1')==='linked'&&st('o2')==='done','phone states linked/done');ok(E('S.tx.filter(function(x){return x.id=='+manId+'})[0].smsfp')==='R:020000000903','manual op linked (no double count)');ok(txN()===4,'only the new one added');audit('old recovered');

// ===== 6) رسالة مسترجعة من رقم موبايل عادي → مشكوك (متشالة من التحديد) =====
await phone(vf(999,'01177777777','9849.50','020000000905'),'+201099998888',Date.now(),'f1',true);await poll();E('rvOpen()');
ok(JSON.parse(E('JSON.stringify(RV.sel)'))[lid('f1')]===false,'fake recovered row unchecked');E("rvApply([],'test')");ok(st('f1')==='rej'&&txN()===4,'fake recovered rejected');audit('fake');

// ===== 7) التطبيق القديم (من غير man) لسه شغال زي ما هو =====
const lb=(E('W(5).bal')+50).toFixed(2);await phone(vf(50,'01188888888',lb,'020000000906'),'VF-Cash',Date.now(),'legacy');await poll();ok($('ov').classList.contains('on')&&E('!!timer'),'legacy live message still auto-counts: '+$('mwarn').textContent);click('mok');ok(txN()===5&&st('legacy')==='done','legacy recorded');audit('legacy');

srv.close();ok(errs.length===0,'runtime errors '+errs.join('|'));console.log(fail?'V1.4.2 FAILED '+fail+'/'+n:'V1.4.2 TESTS PASSED ('+n+')');process.exit(fail?1:0)})();
