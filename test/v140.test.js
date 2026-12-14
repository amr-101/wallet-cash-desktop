// 1.4.0: واجهة مبسطة (القائمة/التبويبات/«؟»)، صلاحيات تفصيلية، تعديل/حذف/إلغاء بسبب + سلة محذوفات + سجل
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
E("S.users=[{id:900,name:'admin',role:'admin',on:true},{id:901,name:'staff',role:'staff',on:true}];S.nid=1000;S.wallets.push({id:5,type:'vf',name:'VF',phone:'01000000000',bal:8000,open:8000,lim:{sd:1e6,rd:1e6,sm:1e7,rm:1e7},u0:{ts:Date.now(),sd:0,rd:0,sm:0,rm:0}},{id:6,type:'ip',name:'IP',phone:'ip@x',bal:5000,open:5000,lim:{sd:1e6,rd:1e6,sm:1e7,rm:1e7},u0:{ts:Date.now(),sd:0,rd:0,sm:0,rm:0}});fillW();me=S.users[0];enter(me)");
set('sh0','5000');click('shgo');set('shxw','افتتاح');click('shgo');ok(E('!!S.shift'),'shift opened');E("nav('dash')");audit('start');
const cash=()=>E('S.cash'),bal=w=>E('W('+w+').bal'),r2=v=>Math.round(v*100)/100,hid=id=>{let e=$(id);while(e&&e.tagName!=='SECTION')e=e.parentNode;return !e||e.hidden||e.classList.contains('pthide')};
const asStaff=()=>E("me=S.users[1];enter(me)"),asAdmin=()=>E("me=S.users[0];enter(me)");

// ===== 1) الإصدار =====
const PV=require('../package.json').version;ok(E('APPV')===PV,'APPV = package.json '+PV);ok(E('CHANGELOG[0].v')===PV,'in-app changelog '+PV);

// ===== 2) القائمة: الأساسي + المزيد =====
ok(!$('n-more').hidden,'more button shown');ok($('n-mach').classList.contains('nmore')&&!$('n-send').classList.contains('nmore'),'machines under more, send pinned');
click('n-more');ok($('nav').classList.contains('all'),'more expands');ok(E('cur')==='dash','more does not navigate');click('n-more');ok(!$('nav').classList.contains('all'),'more collapses');
E("nav('mach')");ok(!$('n-mach').classList.contains('nmore'),'current page always visible');E("nav('dash')");ok($('n-mach').classList.contains('nmore'),'hidden again after leaving');
E("nav('set')");$('scr_mach').checked=true;$('scr_send').checked=false;click('scrsave');ok(E("S.ui.nav.indexOf('mach')>=0&&S.ui.nav.indexOf('send')<0"),'custom nav saved');E("nav('dash')");ok(!$('n-mach').classList.contains('nmore')&&$('n-send').classList.contains('nmore'),'custom nav applied');
E("nav('set')");click('scrauto');ok(E('S.ui.nav===undefined'),'nav back to auto');E("nav('set')");$('uihelp').checked=false;click('scrsave');ok(W.document.body.classList.contains('nohelp'),'help icons can be hidden');click('scrauto');ok(!W.document.body.classList.contains('nohelp'),'help back on');
E("nav('dash')");

// ===== 3) عنوان كل شاشة + تبويبات فوق (1.4.1) =====
const tab=t=>$('ptb').querySelector('[data-pt="'+t+'"]'),tabs=()=>[].map.call($('ptb').children,b=>b.getAttribute('data-pt')).join(',');
E("nav('set')");ok($('pht').textContent==='الإعدادات'&&$('phs').textContent.includes('النسخ الاحتياطي'),'settings page title + subtitle');ok(!$('ptb').hidden&&tabs()==='store,look,users,perm,money,sms,data,lic,bin','settings tabs: '+tabs());
ok(E('stab')==='store'&&tab('store').getAttribute('aria-selected')==='true'&&!hid('h-pm')&&hid('h-scr')&&hid('h-cm')&&hid('h-us')&&hid('h-th')&&hid('h-bin'),'store tab only');
tab('users').click();ok(!hid('h-us')&&hid('h-pp')&&hid('h-pm')&&E('stab')==='users','users tab');tab('perm').click();ok(!hid('h-pp')&&!hid('h-ro')&&hid('h-us'),'permissions + roles tab');
tab('money').click();ok(!hid('h-cm')&&!hid('h-ct')&&!hid('h-fe')&&hid('h-pp'),'money tab');tab('sms').click();ok(!hid('h-sl')&&hid('h-cm'),'sms tab');tab('data').click();ok(!hid('h-bk')&&!hid('h-dm')&&!hid('h-dt'),'backup/data tab');
tab('look').click();ok(!hid('h-scr')&&!hid('h-th'),'look tab');tab('lic').click();ok(!hid('h-lc')&&!hid('h-up'),'license tab');
E("nav('dash')");ok(hid('h-pm')&&$('ptb').hidden&&$('pht').textContent==='لوحة التحكم','dashboard: title, no tabs, settings hidden');E("nav('set')");ok(E('stab')==='lic'&&!hid('h-lc'),'tab remembered per page');tab('store').click();
E("nav('mach')");ok(tabs()==='op,mc,ag,sv,rc'&&!hid('h-mo')&&!hid('h-mol')&&hid('h-mc')&&hid('h-ag'),'machines tabs: '+tabs());tab('ag').click();ok(!hid('h-ag')&&hid('h-mo'),'agents tab');tab('op').click();
E("nav('prod')");ok(tabs()==='list,add,imp,st,imei'&&!hid('h-pll')&&hid('h-pf'),'products tabs');E("nav('pur')");ok(tabs()==='new,used,list'&&!hid('h-pu')&&hid('h-pul'),'purchases tabs');
E("nav('pos')");ok(tabs()==='sell,inv'&&!hid('h-pos')&&hid('h-psl'),'pos tabs');E("nav('inst')");ok(tabs()==='list,add','inst tabs');E("nav('fix')");ok(tabs()==='list,add','fix tabs');E("nav('recon')");ok(tabs()==='m,d,s','recon tabs');
E("PT.sel=0;nav('party')");ok(tabs()==='list,add'&&!hid('h-pl')&&hid('h-pa'),'party tabs');ok($('ptdc').hidden,'empty statement card hidden until a party is picked');tab('add').click();ok(!hid('h-pa')&&hid('h-pl'),'add tab');set('ptn','تبويب');click('ptadd');ok(E("PTAB.party")==='list'&&!hid('h-pl'),'after adding, back to the list');
tab('add').click();set('ptn','');click('ptadd');ok(E("PTAB.party")==='add','failed add stays on the form');tab('list').click();
E("nav('wal')");ok(tabs()==='list,add','wallet tabs');E("nav('exp')");ok($('ptb').hidden&&$('pht').textContent==='المصروفات','single-section page has no tabs');
asStaff();E("nav('prod')");ok(tabs()==='list,imei','staff without stock permission: no add/import/stocktake tabs: '+tabs());asAdmin();
$('ptb').querySelector('[aria-selected="true"]').focus();ev($('ptb'),'keydown');E("nav('dash')");

// ===== 4) علامة «؟» =====
E("nav('send')");const hq=s=>W.document.querySelector(s+' .hq');ok(!!hq('label[for="am"]')&&!!hq('#h-new')&&!!hq('label[for="fby"]'),'help icons on fields and heading');
hq('label[for="df"]').click();ok($('hlp').classList.contains('on')&&$('hlp').textContent===E('HELP.df'),'click shows help text');ok(!$('df').checked,'clicking ? does not toggle the checkbox');
hq('label[for="df"]').click();ok(!$('hlp').classList.contains('on'),'second click hides');hq('label[for="am"]').click();$('h-list').click();ok(!$('hlp').classList.contains('on'),'click outside hides');
ev(hq('label[for="cm"]'),'mouseover');ok($('hlp').classList.contains('on'),'hover shows');ev(hq('label[for="cm"]'),'mouseout');ok(!$('hlp').classList.contains('on'),'leaving hides');
E("nav('recv')");E("nav('send')");ok(!!hq('#h-new'),'heading help survives mode switch');ok(E('Object.keys(HELP).length')>=100,'100+ help texts: '+E('Object.keys(HELP).length'));
set('am','1000');ok($('fsum').textContent.includes('رسوم الشبكة')&&$('fsum').textContent.includes('على المحل'),'fee summary line: '+$('fsum').textContent);

// ===== 5) جدول الصلاحيات =====
ok(E('PKEYS.length')>=30,'detailed permissions: '+E('PKEYS.length'));E("nav('set')");ok(E("PKEYS.every(function(k){return !!$('pm_'+k)})"),'general grid has every permission');
asStaff();ok(E("can('tx')&&can('exp')&&can('madj')&&!can('tx_ed')&&!can('tx_del')&&!can('exp_del')&&!can('rep')&&!can('old')"),'defaults = old staff behavior, edits/deletes off');
ok($('n-rep').hidden,'reports hidden for staff');E("nav('rep')");ok(E('cur')==='dash','reports blocked');
asAdmin();E("nav('set')");$('pm_exp').checked=false;$('pm_fund').checked=false;$('pm_rep').checked=true;click('pmsave2');ok(E('S.perm.exp===false&&S.perm.rep===true'),'general perms saved');ok(E("S.log[0].a")==='تعديل الصلاحيات العامة'&&E("S.log[0].d").includes('المصروفات'),'perm change logged: '+E("S.log[0].d"));
asStaff();ok($('n-exp').hidden&&$('n-fund').hidden&&!$('n-rep').hidden,'nav follows permissions');E("nav('fund')");ok(E('cur')==='dash'&&say().includes('صلاحية'),'fund page blocked');
const ne=E('S.exp.length');set('ed','x');set('ea','5');click('eadd');ok(E('S.exp.length')===ne&&say().includes('صلاحية'),'expense button blocked: '+say());E("nav('rep')");ok(E('cur')==='rep','reports allowed when granted');
asAdmin();E("nav('set')");W.document.querySelector('[data-pgd="pm_"]').click();ok($('pm_exp').checked&&$('pm_fund').checked&&!$('pm_rep').checked&&!$('pm_tx_del').checked,'defaults button');click('pmsave2');
asStaff();ok(!$('n-exp').hidden,'expenses back');asAdmin();

// ===== 6) تعديل المعاملات =====
E("nav('dash')");ok(E("addTx({t:'send',w:5,phone:'01099999999',name:'a',amt:1000,com:10,fee:1,fb:'s'})")===true,'send ok');let x=E('S.tx[0].id');let c0=cash(),w0=bal(5);
E("nav('tx')");ok(!!$('list').querySelector('[data-ed="'+x+'"]')&&!!$('list').querySelector('[data-d="'+x+'"]'),'admin sees edit + delete');
$('list').querySelector('[data-ed="'+x+'"]').click();ok($('gmod').classList.contains('on')&&!!$('g_am'),'edit dialog');ok(!!W.document.querySelector('label[for="g_why"] .hq'),'help inside dialog');
set('g_am','1200');set('g_cm','12');set('g_fe','2');set('g_fb','c');click('gok');ok(say().includes('سبب')&&E('TX('+x+').amt')===1000,'reason required');
set('g_why','غلطة في المبلغ');click('gok');ok(!$('gmod').classList.contains('on'),'dialog closed');
ok(r2(bal(5)-w0)===-201&&r2(cash()-c0)===204,'edit moved wallet −201 and cash +204: '+r2(bal(5)-w0)+' / '+r2(cash()-c0));
ok(E('TX('+x+').fc')===2&&E('TX('+x+').eh.length')===1&&E('TX('+x+').ba')===r2(E('TX('+x+').bb')-1202),'fields, history, after-balance');ok(E("S.log[0].a")==='تعديل معاملة'&&E("S.log[0].d").includes('المبلغ: 1,000 ← 1,200'),'edit logged: '+E("S.log[0].d"));audit('tx edit');
E("render()");ok($('list').innerHTML.includes('معدّلة'),'edited tag');
ok(E("txEdit(TX("+x+"),{phone:'01099999999',name:'a',amt:1200,com:12,fee:2,fb:'c'},'x')")===false&&say().includes('مفيش تغيير'),'no-change rejected');
E("addTx({t:'recv',w:6,phone:'01011111111',amt:100,com:0})");const rx=E('S.tx[0].id');c0=cash();ok(E("txEdit(TX("+rx+"),{phone:'01011111111',name:'',amt:"+(c0+500)+",com:0,fee:0,fb:'s'},'x')")===false&&say().includes('النقدية'),'recv edit beyond drawer rejected: '+say());ok(E('TX('+rx+').amt')===100&&cash()===c0,'rejected edit fully reverted');audit('edit revert');
E("W(6).lim.sd=E_LIM=used(6,'recv','d')+50;W(6).lim.rd=used(6,'recv','d')+50");ok(E("txEdit(TX("+rx+"),{phone:'01011111111',name:'',amt:200,com:0,fee:0,fb:'s'},'x')")===false&&say().includes('الحد'),'edit respects wallet limit: '+say());E("W(6).lim={sd:1e6,rd:1e6,sm:1e7,rm:1e7}");
E("addTx({t:'recv',w:5,phone:'01011111111',amt:300,com:3,def:true})");const dx=E('S.tx[0].id');c0=cash();w0=bal(5);ok(E("txEdit(TX("+dx+"),{phone:'01011111111',name:'',amt:400,com:4,fee:0,fb:'s'},'x')")===true,'deferred edit ok');ok(cash()===c0&&bal(5)===w0+100,'deferred edit: cash untouched, wallet +100');
E("nav('debts')");$('list').querySelector('[data-s="'+dx+'"]').click();ok(cash()===r2(c0-396),'settle uses edited amount: '+(cash()-c0));audit('deferred edit');
// SMS: المبلغ مقفول والعمولة بتتعدل
E("nav('sms')");E("$('sms').value=SAMP[0]");click('sendsms');click('mok');const sx=E('S.tx[0].id');ok(E('TX('+sx+').src')==='SMS','sms tx');E("nav('tx')");$('list').querySelector('[data-ed="'+sx+'"]').click();ok($('g_am').disabled&&!$('g_cm').disabled,'sms amount locked');
const sa=E('TX('+sx+').amt');set('g_am','1');set('g_cm','15');set('g_why','عمولة');click('gok');ok(E('TX('+sx+').amt')===sa&&E('TX('+sx+').com')===15,'sms: commission edited, amount kept');audit('sms edit');
// مربوطة: المبلغ والعمولة مقفولين
E("nav('link')");set('lkwa','5');set('lkwb','6');set('lkpa','01011112222');set('lkpb','01022223333');set('lka','500');set('lkc','10');set('lkf','0');set('lkm','cash');click('lkgo');const lx=E('S.tx[0].id');
E("nav('tx')");$('list').querySelector('[data-ed="'+lx+'"]').click();ok($('g_am').disabled&&$('g_cm').disabled,'linked amount+commission locked');set('g_nm','محمد');set('g_why','اسم');click('gok');ok(E('TX('+lx+').name')==='محمد','linked name edited');audit('linked edit');

// ===== 7) حذف المعاملات وسلة المحذوفات =====
E("addTx({t:'send',w:5,phone:'01099999999',amt:2000,com:20,fee:0,fb:'s'})");const bx=E('S.tx[0].id');const keep=cash();E("cashMv('out',"+(100-keep)+",'سحب اختبار','')");
E("nav('tx')");$('list').querySelector('[data-d="'+bx+'"]').click();ok(say().includes('النقدية')&&!E('TX('+bx+').del')&&!$('askm').classList.contains('on'),'delete blocked when drawer cannot reverse: '+say());
E("cashMv('in',"+(keep-100)+",'رجوع','')");$('list').querySelector('[data-d="'+bx+'"]').click();answer('عميل لغى');ok(E('TX('+bx+').del')===true&&E('TX('+bx+').dl.why')==='عميل لغى','deleted with reason');audit('tx delete');
E("nav('set')");tab('bin').click();ok($('binl').innerHTML.includes('عميل لغى'),'bin shows reason');$('binl').querySelector('[data-bt="'+bx+'"]').click();ok(!E('TX('+bx+').del'),'restored');audit('tx restore');

// ===== 8) صلاحية الموظف: ورديته بس =====
asAdmin();E("nav('set')");set('ron','كاشير');E("roForm()");set('ron','كاشير');$('ro_tx_ed').checked=true;$('ro_tx_del').checked=true;click('rosave');const RID=E('S.roles[0].id');E("S.users[1].rid="+RID);ok($('rol').innerHTML.includes('من '+E('PKEYS.length')),'role summary');
asStaff();E("nav('tx')");ok(!!$('list').querySelector('[data-ed="'+bx+'"]'),'staff role sees edit on current-shift tx');
E("S.shift.id=S.nid++");E("render()");ok(!$('list').querySelector('[data-ed="'+bx+'"]')&&!$('list').querySelector('[data-d="'+bx+'"]'),'old-shift tx: no buttons for staff');E("txDel("+bx+")");ok(say().includes('وردية قديمة')&&!E('TX('+bx+').del'),'old-shift delete blocked: '+say());
E("roleOf("+RID+").p.old=true");E("render()");ok(!!$('list').querySelector('[data-d="'+bx+'"]'),'with «old» permission staff can act');$('list').querySelector('[data-d="'+bx+'"]').click();answer('خطأ');ok(E('TX('+bx+').del')===true,'staff deleted old tx with permission');audit('staff old delete');
asAdmin();

// ===== 9) المصروفات: تعديل وحذف واسترجاع =====
E("nav('exp')");c0=cash();set('ed','كهربا');set('ea','100');click('eadd');const ex=E('S.exp[0].id');ok(cash()===c0-100,'expense added');
$('elist').querySelector('[data-ee="'+ex+'"]').click();set('g_ea','150');set('g_why','فاتورة أكبر');click('gok');ok(cash()===c0-150&&E('S.exp[0].amt')===150&&E('S.exp[0].eh.length')===1,'expense edit up');audit('exp edit up');
$('elist').querySelector('[data-ee="'+ex+'"]').click();set('g_ea','80');set('g_why','x');click('gok');ok(cash()===c0-80,'expense edit down');audit('exp edit down');
$('elist').querySelector('[data-e="'+ex+'"]').click();answer('اتسجل غلط');ok(cash()===c0&&!E('S.exp.some(function(e){return e.id=='+ex+'})')&&E("S.bin[0].k")==='exp','expense deleted to bin');audit('exp delete');
E("nav('set')");E("binUi()");$('binl').querySelector('[data-bb]').click();ok(cash()===c0-80&&E('S.exp.some(function(e){return e.id=='+ex+'})'),'expense restored');audit('exp restore');
asStaff();E("nav('exp')");ok(!$('elist').querySelector('[data-e]')&&!$('elist').querySelector('[data-ee]'),'staff without permission: no edit/delete on expenses');asAdmin();

// ===== 10) إلغاء إيداع/سحب كاش =====
E("nav('cashmv')");c0=cash();set('ck','in');set('ca','300');set('cw','تمويل');click('cgo');const cm1=E('S.cm[0].id');$('cmlist').querySelector('[data-cmx="'+cm1+'"]').click();answer('مكرر');
ok(cash()===c0&&E('S.cm[0].rv')===cm1&&E('S.cm[0].d')===-300&&E('S.cm[0].k')==='out','deposit cancelled by reverse move');ok(!$('cmlist').querySelector('[data-cmx]')||!$('cmlist').querySelector('[data-cmx="'+cm1+'"]'),'no cancel on cancelled');audit('cash cancel');
set('ck','out');set('ca','100');set('cw','سلفة');click('cgo');const cm2=E('S.cm[0].id');$('cmlist').querySelector('[data-cmx="'+cm2+'"]').click();answer('رجعت');ok(cash()===c0,'withdrawal cancelled');audit('cash cancel out');
ok(!$('cmlist').querySelector('[data-cmx="'+E('S.cm[0].id')+'"]'),'reverse move itself not cancellable');
E("S.cm.filter(function(m){return m.id=="+cm2+"})[0].cx=999999");ok(E('auditData()').some(s=>s.includes('حركة عكسية')),'audit catches broken cancel');E("S.cm.filter(function(m){return m.id=="+cm2+"})[0].cx=S.cm.filter(function(m){return m.rv=="+cm2+"})[0].id");audit('cash cx restored');

// ===== 11) إلغاء تغذية/تحويل المحافظ =====
E("nav('fund')");c0=cash();w0=bal(5);let w6=bal(6);set('fk','in');ev($('fk'),'change');set('f1','5');set('fa','1000');set('ff','0');click('fgo');ok(bal(5)===w0+1000&&cash()===c0-1000,'fund in');
const fm1=E('S.fm[0].id');$('flist').querySelector('[data-fmx="'+fm1+'"]').click();answer('غلط');ok(bal(5)===w0&&cash()===c0&&E("S.bin[0].k")==='fm','fund cancelled to bin');audit('fund cancel');
E("nav('set')");E("binUi()");$('binl').querySelector('[data-bb]').click();ok(bal(5)===w0+1000&&cash()===c0-1000&&E('S.fm[0].id')===fm1,'fund restored');audit('fund restore');
E("nav('fund')");set('fk','tr');ev($('fk'),'change');set('f1','5');set('f2','6');set('fa','500');set('ff','2');click('fgo');const fm2=E('S.fm[0].id');w0=bal(5);w6=bal(6);
E("addTx({t:'send',w:6,phone:'01099999999',amt:"+(w6-100)+",com:0,fee:0,fb:'s'})");E("nav('fund')");$('flist').querySelector('[data-fmx="'+fm2+'"]').click();ok(say().includes('رصيد')&&!$('askm').classList.contains('on'),'transfer cancel blocked when target wallet spent: '+say());
E("addTx({t:'recv',w:6,phone:'01099999999',amt:"+(w6-100)+",com:0})");E("nav('fund')");$('flist').querySelector('[data-fmx="'+fm2+'"]').click();answer('x');ok(bal(5)===w0+502&&bal(6)===w6-500,'transfer cancelled');audit('transfer cancel');

// ===== 12) إلغاء السندات =====
E("nav('party')");set('ptn','عميل 1');set('ptph','01012345678');click('ptadd');const PT1=E("S.pt.find(p=>p.name==='عميل 1').id");c0=cash();
E("voucher("+PT1+",'in')");set('g_a','200');set('g_m','cash');click('gok');ok(cash()===c0+200&&E('pbm()['+PT1+']')===-200,'voucher in');
E("PT.sel="+PT1+";ptv()");ok(!!$('ptd2').querySelector('[data-pte]')&&!!$('ptd2').querySelector('[data-vcx]'),'statement shows edit + cancel');$('ptd2').querySelector('[data-vcx]').click();answer('مكرر');
ok(cash()===c0&&Math.abs(E('pbm()['+PT1+']')||0)<0.001&&!!E('S.vc[0].cx'),'voucher cancelled');audit('voucher cancel');
w0=bal(5);E("voucher("+PT1+",'out')");set('g_a','100');set('g_m','wallet');set('g_w','5');click('gok');ok(bal(5)===w0-100,'voucher out wallet');E("ptv()");$('ptd2').querySelector('[data-vcx]').click();answer('x');ok(bal(5)===w0,'wallet voucher cancelled');audit('voucher wallet cancel');
ok(!$('ptd2').querySelector('[data-vcx]'),'no cancel on cancelled vouchers');E("S.pl.pop()");ok(E('auditData()').some(s=>s.includes('سند')),'audit catches half-cancelled voucher');E("plAdd("+PT1+",-100,'إلغاء سند','V'+S.vc[0].no)");audit('voucher pl restored');
E("S.vc[0].ins=1;S.vc[0].cx=0");E("vcCancel(S.vc[0].id)");ok(say().includes('قسط'),'installment voucher cannot be cancelled here');E("S.vc[0].ins=0;S.vc[0].cx={at:1,u:'',why:''}");
$('ptd2').querySelector('[data-pte]').click();set('g_pn','عميل واحد');set('g_pp','01012345679');click('gok');ok(E("S.pt.find(p=>p.id=="+PT1+").name")==='عميل واحد','party edited');audit('party edit');

// ===== 13) إلغاء عمليات الماكينات =====
E("nav('mach')");set('mcn','م1');set('mco','2000');click('mcadd');set('msn','شحن');set('msf','3');set('msfp','0');set('msc','1');click('msadd');const MC=E('S.mc[0].id'),SV=E('S.ms[S.ms.length-1].id');
const allNet=()=>{E("nav('rep')");set('rt','all');click('rgo');const t=$('rout').querySelectorAll('tr');return +t[t.length-1].children[1].textContent.replace(/,/g,'')};
let p0=allNet();E("nav('mach')");c0=cash();set('mom',String(MC));set('mos',String(SV));set('moa','100');set('mor','R1');click('mogo');ok(cash()===c0+103&&E('M('+MC+').bal')===2000-99,'machine op');ok(Math.abs(allNet()-p0-4)<0.01,'profit +4');
E("nav('mach')");$('mol').querySelector('[data-mox]').click();answer('اتعملت غلط');ok(cash()===c0&&E('M('+MC+').bal')===2000&&E('S.mo.length')===0&&E("S.bin[0].k")==='mo','machine op cancelled');ok(Math.abs(allNet()-p0)<0.01,'profit back');audit('mo cancel');
E("nav('set')");E("binUi()");$('binl').querySelector('[data-bb]').click();ok(E('S.mo.length')===1&&cash()===c0+103,'machine op restored');audit('mo restore');
E("nav('mach')");set('mom',String(MC));set('mos',String(SV));set('moa','50');set('mor','R2');set('mop','wallet');set('mow','5');w0=bal(5);click('mogo');ok(bal(5)===w0+53,'wallet machine op');$('mol').querySelector('[data-mox="'+E('S.mo[0].id')+'"]').click();answer('x');ok(bal(5)===w0,'wallet op cancelled');audit('mo wallet cancel');
const mfx=E("JSON.stringify(S.mf.shift())");ok(E('auditData()').some(s=>s.includes('ماكينة')),'audit catches broken machine cancel');E("S.mf.unshift(JSON.parse("+JSON.stringify(mfx)+"))");audit('mf restored');
$('msl').querySelector('[data-mse="'+SV+'"]').click();set('g_sf','4');click('gok');ok(E('S.ms.find(s=>s.id=='+SV+').f')===4,'service edited');

// ===== 14) المحافظ: تعديل وحذف =====
E("S.wallets.push({id:7,type:'vf',name:'فاضية',phone:'01077777777',bal:0,open:0,lim:{sd:1e6,rd:1e6,sm:1e7,rm:1e7},u0:{ts:Date.now(),sd:0,rd:0,sm:0,rm:0}});fillW();render()");E("nav('wal')");
ok(!!$('wlist').querySelector('[data-we="7"]')&&!!$('wlist').querySelector('[data-wx="5"]'),'wallet edit/delete buttons');ok($('wlist').innerHTML.includes('المتبقي')||$('wlist').querySelectorAll('.ex').length===3,'wallet cards kept');
$('wlist').querySelector('[data-wx="5"]').click();ok(say().includes('حركة')&&E('!!W(5)')&&!$('askm').classList.contains('on'),'used wallet cannot be deleted: '+say());
$('wlist').querySelector('[data-we="7"]').click();set('g_wn','فاضية 2');set('g_wp','0107777');click('gok');ok(say().includes('11 رقم')&&E('W(7).name')==='فاضية','bad phone rejected');
set('g_wp','01077777778');set('g_l1','5000');click('gok');ok(E('W(7).name')==='فاضية 2'&&E('W(7).phone')==='01077777778'&&E('W(7).lim.sd')===5000,'wallet edited');ok(E("S.log[0].a")==='تعديل محفظة','wallet edit logged');audit('wallet edit');
E("nav('wal')");$('wlist').querySelector('[data-wx="7"]').click();answer('مش مستخدمة');ok(!E('W(7)')&&E("S.bin[0].k")==='wal','unused wallet deleted to bin');audit('wallet delete');
E("nav('set')");E("binUi()");$('binl').querySelector('[data-bb]').click();ok(E('!!W(7)')&&E('W(7).name')==='فاضية 2','wallet restored');audit('wallet restore');
asStaff();E("walv()");ok(!$('wlist').querySelector('[data-we]')&&!$('wlist').querySelector('[data-wx]'),'staff: no wallet edit/delete');asAdmin();

// ===== 15) المستخدمين =====
E("nav('set')");tab('users').click();ok(!!$('ulist').querySelector('[data-ued="901"]'),'user edit button');
$('ulist').querySelector('[data-ued="901"]').click();set('g_un','admin');click('gok');ok(say().includes('موجود'),'duplicate name rejected');set('g_un','staff');set('g_ur','staff');click('gok');
$('ulist').querySelector('[data-ued="900"]').click();set('g_ur','staff');click('gok');ok(say().includes('نفسك')&&E('S.users[0].role')==='admin','cannot demote yourself');click('gno');
E("nav('set')");$('ulist').querySelector('[data-ued="901"]').click();set('g_un','موظف 1');click('gok');ok(E('S.users[1].name')==='موظف 1','user renamed');ok(E("S.log[0].a").includes('مستخدم'),'user edit logged: '+E("S.log[0].a"));

// ===== 16) تنبيهات المدير والرقابة =====
asAdmin();const al=E("(function(){var L=[];extraAlerts(L);return L.join(' | ')})()");ok(al.includes('النهارده فيه حذف'),'admin alert for today edits/deletes: '+al);
ok(E("fraudList(0,Date.now()).join(' | ')").includes('عدّل أو لغى'),'fraud list flags many edits');
asStaff();ok(!E("(function(){var L=[];extraAlerts(L);return L.join(' | ')})()").includes('النهارده فيه حذف'),'staff does not see edit alerts');asAdmin();

// ===== 17) الحفظ والرجوع =====
const snap=E('JSON.stringify(S)');E("S=JSON.parse("+JSON.stringify(snap)+");defaults();render()");audit('roundtrip');
ok(E('S.bin.length')>=1&&E('S.tx.some(function(x){return x.eh&&x.eh.length})')&&E('S.tx.some(function(x){return x.dl})'),'bin, edit history, delete info persisted');
ok(errs.length===0,'runtime errors: '+errs.join(' | '));
console.log(fail?'V140 FAILED '+fail:'V140 TESTS PASSED ('+n+')');process.exit(fail?1:0)})();
