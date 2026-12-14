// 1.3.8: رصيد قبل/بعد + مطابقة رصيد SMS، سحب+إيداع مربوط، عمولة بدون محفظة، أدوار مخصصة، سجل أحداث بفلاتر
const {JSDOM}=require('jsdom');const fs=require('fs');const crypto=require('crypto');
const file=process.argv[2]||require('path').join(__dirname,'..','app','index.html');
(async()=>{let fail=0,n=0;const ok=(c,m)=>{n++;if(!c){fail++;console.log('FAIL:',m)}};
const html=fs.readFileSync(file,'utf8').replace(/\r\n/g,'\n');const errs=[];
const d=new JSDOM(html,{runScripts:'dangerously',pretendToBeVisual:true,url:'file:///app/index.html',beforeParse(w){Object.defineProperty(w,'crypto',{value:crypto.webcrypto});w.TextEncoder=TextEncoder;w.addEventListener('error',e=>errs.push(e.message));w.HTMLElement.prototype.scrollIntoView=function(){};w.scrollTo=function(){};w.print=function(){};w.open=function(u){w._opened=u}}});
await new Promise(r=>setTimeout(r,400));const W=d.window,$=id=>W.document.getElementById(id);const ev=(e,t)=>e.dispatchEvent(new W.Event(t,{bubbles:true}));
const E=s=>W.eval(s);const set=(id,v)=>{$(id).value=v;ev($(id),'input');ev($(id),'change')};const click=id=>$(id).click();
const audit=m=>{const a=E('auditData()');ok(a.length===0,'audit after '+m+': '+a.join(' | '))};
E("var _t=toast;toast=function(m){toast.last=m;_t(m)}");const say=()=>E('toast.last');
const answer=v=>{if(v!=null)$('af').value=v;click('aok')};
ok(errs.length===0,'load errors '+errs.join('|'));
E("S.users=[{id:900,name:'admin',role:'admin',on:true},{id:901,name:'staff',role:'staff',on:true}];S.nid=1000;S.wallets.push({id:5,type:'vf',name:'VF',phone:'01000000000',bal:8000,open:8000,lim:{sd:1e6,rd:1e6,sm:1e7,rm:1e7},u0:{ts:Date.now(),sd:0,rd:0,sm:0,rm:0}},{id:6,type:'ip',name:'IP',phone:'01100000000',bal:5000,open:5000,lim:{sd:1e6,rd:1e6,sm:1e7,rm:1e7},u0:{ts:Date.now(),sd:0,rd:0,sm:0,rm:0}});fillW();me=S.users[0];enter(me)");
set('sh0','5000');click('shgo');set('shxw','افتتاح');click('shgo');ok(E('!!S.shift'),'shift opened');E("nav('dash')");audit('start');
const cap=()=>E('capital().total'),cash=()=>E('S.cash'),bal=w=>E('W('+w+').bal');
const allNet=()=>{E("nav('rep')");set('rt','all');click('rgo');const t=$('rout').querySelectorAll('tr');return +t[t.length-1].children[1].textContent.replace(/,/g,'')};

// ===== 1) رصيد قبل/بعد لكل عملية =====
ok(E("addTx({t:'send',w:5,phone:'01099999999',amt:1000,com:10,fee:1,fb:'s'})")===true,'send ok');
ok(E('S.tx[0].bb')===8000&&E('S.tx[0].ba')===6999,'send before/after 8000→6999 got '+E('S.tx[0].bb')+'→'+E('S.tx[0].ba'));
ok(E("addTx({t:'recv',w:5,phone:'01099999999',amt:500,com:5})")===true,'recv ok');ok(E('S.tx[0].bb')===6999&&E('S.tx[0].ba')===7499,'recv before/after');
E("nav('tx')");ok($('list').innerHTML.includes('رصيد المحفظة: 6,999 ← 7,499'),'list shows before/after');audit('bb/ba');
E("S.tx[0].ba+=1");ok(E('auditData()').some(x=>x.includes('الرصيد قبل/بعد')),'audit detects tampered before/after');E("S.tx[0].ba-=1");audit('restore ba');
E("walMv(5,-1,'اختبار','T')");ok(E('S.wm[0].bb')===7499&&E('S.wm[0].ba')===7498,'walMv stores before/after');E("walMv(5,1,'اختبار','T')");

// ===== 2) مطابقة رصيد الـSMS =====
// رسالة استلام 750 والرصيد فيها 8200.50؛ السيستم 7499 → بعد الاستلام 8249 → فرق −48.50
E("nav('sms')");E("$('sms').value=SAMP[0]");click('sendsms');click('mok');
let x=E('JSON.parse(JSON.stringify(S.tx[0]))');ok(x.src==='SMS'&&x.amt===750,'sms tx recorded '+say());
ok(x.bb===7499&&x.ba===8249&&x.sb===8200.5&&x.sd===-48.5,'sms balance diff stored: '+JSON.stringify([x.bb,x.ba,x.sb,x.sd]));ok(!!x.smsid,'sms id linked');
E("nav('tx')");ok($('list').innerHTML.includes('فرق رصيد'),'diff tag in list');
const c0=cap(),p0=allNet();E("nav('recon')");ok(E('cur')==='recon','recon page opens');ok($('rcl').innerHTML.includes('سوّي الفرق'),'diff listed for reconciliation');
$('rcl').querySelector('[data-rcf]').click();ok(bal(5)===8200.5,'wallet set to SMS balance via walMv: '+bal(5));ok(E('S.wm[0].ref')==='RC'&&E('S.wm[0].d')===-48.5,'RC wallet movement');
ok(E('S.tx[0].rcd')>0,'tx marked reconciled');ok(E("S.sms[0].st")==='done'&&!E("S.sms[0].fix"),'sms inbox resolved too');ok(!$('rcl').innerHTML.includes('سوّي الفرق'),'no open diffs');
ok(Math.abs((cap()-c0)-(-48.5))<0.01,'capital −48.5');ok(Math.abs((allNet()-p0)-(-48.5))<0.01,'net profit includes reconciliation diff');audit('sms reconcile');
E("nav('tx')");ok(!$('list').innerHTML.includes('فرق رصيد'),'diff tag gone after reconcile');
// رسالة مطابقة (تحويل 300 رصيد 1500.25) — نخلي الرصيد مظبوط قبلها
E("nav('recon')");set('rcw','5');set('rcb','1801.25');ok($('rcdiff').textContent.includes('الفرق'),'diff preview');click('rcgo');answer();ok(bal(5)===1801.25,'manual reconcile to 1801.25: '+bal(5)+' '+say());ok(E('S.rc[0].d')===r2(1801.25-8200.5),'rc stores diff');audit('manual reconcile');
function r2(v){return Math.round(v*100)/100}
set('rcb','1801.25');click('rcgo');ok(E('S.rc[0].d')===0&&E("S.log[0].a")==='مطابقة رصيد','zero-diff reconcile recorded as match');
E("nav('sms')");E("$('sms').value=SAMP[1]");click('sendsms');click('mok');x=E('JSON.parse(JSON.stringify(S.tx[0]))');ok(x.t==='send'&&x.sb===1500.25&&x.sd===0,'matching SMS has zero diff: '+JSON.stringify([x.ba,x.sb,x.sd]));
// تجاهل فرق
E("addTx({t:'recv',w:5,phone:'01099999999',amt:100,com:0,sb:2000})");ok(E('S.tx[0].sd')===r2(2000-E('S.tx[0].ba')),'sb via option');E("nav('recon')");const bIgn=bal(5);$('rcl').querySelector('[data-rci]').click();answer('رسالة قديمة');ok(E('S.tx[0].rcd')===-1&&bal(5)===bIgn,'ignore keeps balance');audit('ignore');
set('rcw','5');set('rcb','-5');click('rcgo');ok(say().includes('اكتب الرصيد'),'negative actual balance rejected');
E("nav('rep')");set('rt','bal');click('rgo');ok($('rout').innerHTML.includes('رصيد الرسالة')&&$('rout').innerHTML.includes('اتسوّى'),'bal report');

// ===== 3) سحب + إيداع مربوط =====
E("cashMv('in',10000,'تمويل','')");
E("nav('link')");ok(E('cur')==='link','link page');set('lkwa','5');set('lkwb','6');set('lkpa','01011112222');set('lkpb','01022223333');set('lka','1000');
set('lkc','20');set('lkf','2');set('lkm','ded');ok($('lksum').innerHTML.includes('980'),'summary shows sent amount');
let A0=bal(5),B0=bal(6),C0=cash(),K0=cap(),P0=allNet();E("nav('link')");set('lkwa','5');set('lkwb','6');set('lkpa','01011112222');set('lkpb','01022223333');set('lka','1000');set('lkc','20');set('lkf','2');set('lkm','ded');
click('lkgo');ok(say()==='تم تسجيل العملية المربوطة','linked ok: '+say());
ok(bal(5)===A0+1000,'A +1000');ok(bal(6)===B0-982,'B −(980+2) got '+(bal(6)-B0));ok(Math.abs(cash()-C0)<0.001,'cash unchanged (commission deducted)');
ok(Math.abs((cap()-K0)-18)<0.01,'capital +18 (20−2)');ok(Math.abs((allNet()-P0)-18)<0.01,'profit +18');
const LK=E('S.tx[0].lk');ok(LK&&E('S.tx[1].lk')===LK&&E('S.tx[0].t')!==E('S.tx[1].t'),'two legs linked');audit('linked ded');
E("nav('tx')");ok($('list').innerHTML.includes('سحب + إيداع مربوط'),'linked tag');
// العمولة كاش
A0=bal(5);B0=bal(6);C0=cash();E("nav('link')");set('lkwa','5');set('lkwb','6');set('lkpa','01011112222');set('lkpb','01022223333');set('lka','500');set('lkc','10');set('lkf','0');set('lkm','cash');click('lkgo');
ok(bal(5)===A0+500&&bal(6)===B0-500&&Math.abs(cash()-C0-10)<0.001,'cash-commission mode: cash +10');audit('linked cash');
// منع
set('lkwa','5');set('lkwb','5');set('lka','100');click('lkgo');ok(say().includes('مختلفتين'),'same wallet blocked');set('lkwb','6');set('lkpb','123');click('lkgo');ok(say().includes('11 رقم'),'bad phone blocked');set('lkpb','01022223333');set('lka','100');set('lkc','150');set('lkm','ded');click('lkgo');ok(say().includes('أكبر من المبلغ'),'commission > amount blocked');
E("W(6).bal=W(6).bal");set('lkc','0');set('lka',String(bal(6)+50));set('lkf','0');const nTx=E('S.tx.length');click('lkgo');ok(E('S.tx.length')===nTx,'insufficient B balance: nothing recorded ('+say()+')');
// rollback: الاستلام يفشل بعد التحويل (محفظة تجريبية)
E("S.wallets.push({id:7,type:'vf',name:'DEMO',phone:'01200000000',bal:0,demo:true,lim:{sd:1e6,rd:1e6,sm:1e7,rm:1e7}})");const op=W.document.createElement('option');op.value='7';op.textContent='DEMO';$('lkwa').appendChild(op);
$('lkwa').value='7';set('lkwb','6');set('lkpa','01011112222');set('lkpb','01022223333');set('lka','100');set('lkc','0');set('lkf','0');const b6=bal(6),n6=E('S.tx.length');
E("lkGo()");ok(E('S.tx.length')===n6&&bal(6)===b6,'failed second leg rolled back');ok(E("S.log[0].a")==='إلغاء عملية مربوطة','rollback logged');E("S.wallets=S.wallets.filter(w=>w.id!==7)");audit('rollback');
// حذف طرف = حذف الاتنين، واسترجاعهم مع بعض
A0=bal(5);B0=bal(6);C0=cash();const leg=E("S.tx.find(t=>t.lk==="+LK+").id");E("nav('tx')");$('list').querySelector('[data-d="'+leg+'"]').click();answer('غلط');
ok(E("S.tx.filter(t=>t.lk==="+LK+"&&t.del).length")===2,'both legs deleted');ok(bal(5)===A0-1000&&bal(6)===B0+982&&Math.abs(cash()-C0)<0.001,'both legs reversed');audit('linked delete');
E("nav('set')");E("binUi()");$('binl').querySelector('[data-bt="'+leg+'"]').click();ok(E("S.tx.filter(t=>t.lk==="+LK+"&&!t.del).length")===2,'both legs restored');ok(bal(5)===A0&&bal(6)===B0,'balances back after restore');audit('linked restore');
E("S.tx.find(t=>t.lk==="+LK+").del=true");ok(E('auditData()').some(x=>x.includes('مربوطة')),'audit detects half-deleted linked op');E("S.tx.find(t=>t.lk==="+LK+").del=false");

// ===== 4) عمولة بدون محفظة =====
const w5=bal(5),w6=bal(6);C0=cash();K0=cap();P0=allNet();E("nav('com')");ok(E('cur')==='com','com page');
set('cod','تحويل من موبايل العميل');set('coph','01033334444');set('coa','2000');set('coc','15');click('cogo');ok(say()==='تم تسجيل العمولة','co ok '+say());
ok(Math.abs(cash()-C0-15)<0.001&&bal(5)===w5&&bal(6)===w6,'cash +15, wallets untouched');ok(E("S.cm[0].k")==='com'&&E("S.cm[0].ref").startsWith('CO-'),'via cashMv');
ok(Math.abs(cap()-K0-15)<0.01&&Math.abs(allNet()-P0-15)<0.01,'capital and profit +15');E("nav('com')");ok($('col').innerHTML.includes('تحويل من موبايل العميل'),'listed');
E("nav('dash')");ok($('rep').innerHTML.includes('عمولات بدون محفظة'),'daily summary shows');audit('co');
E("nav('com')");set('cod','');set('coc','5');click('cogo');ok(say()==='اكتب البيان','empty desc blocked');set('cod','x');set('coc','0');click('cogo');ok(say()==='اكتب العمولة','zero blocked');set('coc','3');set('coph','12');click('cogo');ok(say().includes('11 رقم'),'bad phone blocked');set('coph','');
E("S.co[0].c+=1");ok(E('auditData()').some(x=>x.includes('بدون محفظة')),'audit detects tampered commission');E("S.co[0].c-=1");
E("nav('com')");$('col').querySelector('[data-cod]').click();answer('غلط');ok(E('S.co[0].del')===true&&Math.abs(cash()-C0)<0.001,'co delete reverses cash');audit('co delete');

// ===== 5) أدوار مخصصة =====
E("nav('set')");ok($('ur').innerHTML.includes('موظف'),'role select');set('ron','كاشير');E("roForm()");set('ron','كاشير');$('ro_tx_del').checked=true;$('ro_co_del').checked=true;/* 1.4.0: «del» اتقسمت لحذف المعاملات وحذف العمولات */$('ro_log').checked=true;set('rodisc','3');click('rosave');ok(E('S.roles.length')===1,'role added '+say());
const RID=E('S.roles[0].id');ok($('rol').innerHTML.includes('كاشير'),'role listed');
const rb=$('ulist').querySelector('[data-urole="901"]');ok(!!rb,'role button on staff row');rb.click();set('g_ro',String(RID));click('gok');ok(E('S.users[1].rid')===RID,'role assigned');
E("me=S.users[1];enter(me)");ok($('who').textContent.includes('كاشير'),'header shows role');ok(E("can('del')")&&E("can('log')")&&!E("can('cost')")&&!E("can('rec')"),'role permissions');ok(E('permOf().disc')===3,'role discount');
ok(!$('n-log').hidden&&$('n-recon').hidden,'nav visibility by role');E("nav('recon')");ok(E('cur')==='dash','recon blocked for role without rec');E("nav('log')");ok(E('cur')==='log','log allowed');
ok(W.document.body.classList.contains('candel'),'candel class');
E("addTx({t:'send',w:5,phone:'01099999999',amt:50,com:1,fee:0,fb:'s'})");const tid=E('S.tx[0].id');E("nav('tx')");$('list').querySelector('[data-d="'+tid+'"]').click();answer('خطأ كاشير');ok(E('S.tx[0].del')===true,'staff with del permission deletes');audit('staff delete');
E("me=S.users[0];enter(me)");E("nav('set')");$('rol').querySelector('[data-rod]').click();answer();ok(E('S.roles.length')===0&&E('S.users[1].rid')===undefined,'role deleted, user back to general');
E("me=S.users[1];enter(me)");ok(!E("can('del')")&&$('n-log').hidden,'general staff: no del/log');E("nav('log')");ok(E('cur')==='dash','log blocked for general staff');
E("addTx({t:'send',w:5,phone:'01099999999',amt:50,com:1,fee:0,fb:'s'})");const tid2=E('S.tx[0].id');ok(!$('list').querySelector('[data-d="'+tid2+'"]'),'1.4.0: delete button hidden for general staff');E('txDel('+tid2+')');ok(say().includes('صلاحية')&&!E('S.tx[0].del'),'general staff cannot delete');
E("me=S.users[0];enter(me)");
// إضافة مستخدم بدور مباشرة
E("nav('set')");set('ron','مشرف');$('ro_rec').checked=true;click('rosave');const R2=E('S.roles[0].id');E("fillUr()");set('un','سعيد');set('up','123456');$('ur').value='r'+R2;await E("$('uadd').onclick()");await new Promise(r=>setTimeout(r,300));try{click('aok')}catch(e){}
ok(E("(S.users.find(u=>u.name==='سعيد')||{}).rid")===R2,'new user created with role');

// ===== 6) سجل الأحداث بفلاتر =====
for(let i=0;i<600;i++)E("aud('اختبار','سطر "+i+"')");ok(E('S.log.length')>600,'log keeps more than 400 ('+E('S.log.length')+')');
E("nav('log')");ok(E('cur')==='log','log page');const cnt=()=>+$('lgc').textContent.split(' ')[0];const all=cnt();ok(all===E('S.log.length'),'all events counted');ok($('lglist').querySelectorAll('tbody tr').length===500,'shows latest 500 got '+$('lglist').querySelectorAll('tbody tr').length+' all '+all);
set('lga','g:bal');ok(cnt()>0&&cnt()<all&&[...$('lglist').querySelectorAll('tbody tr')].every(r=>/تسوية|مطابقة|ضبط رصيد/.test(r.children[2].textContent)),'group filter: balances ('+cnt()+')');
set('lga','a:حذف معاملة');ok(cnt()===2,'action filter: deletes = 2 got '+cnt());set('lga','');set('lgu','staff');ok(cnt()>0&&[...$('lglist').querySelectorAll('tbody tr')].every(r=>r.children[1].textContent==='staff'),'user filter');
set('lgu','');set('lgq','خطأ كاشير');ok(cnt()===1,'text search');set('lgq','');
const tmw=new Date(Date.now()+864e5);set('lgf',tmw.toISOString().slice(0,10));ok(cnt()===0,'date filter (tomorrow) = 0');click('lgclr');ok(cnt()===all,'clear filters');

// ===== 7) حفظ رأس المال + استرجاع =====
const snap=E('JSON.stringify(S)');E("S=JSON.parse("+JSON.stringify(snap)+");render()");audit('roundtrip');ok(E('S.co.length')>=1&&E('S.rc.length')>=2&&E('S.roles.length')===1,'new data persisted');
E("nav('rep')");['all','bal','tx','log'].forEach(t=>{set('rt',t);click('rgo');ok($('rout').innerHTML.length>10,'report '+t)});
ok(errs.length===0,'runtime errors '+errs.join('|'));console.log(fail?'V138 FAILED '+fail+'/'+n:'V138 TESTS PASSED ('+n+')');process.exit(fail?1:0)})();
