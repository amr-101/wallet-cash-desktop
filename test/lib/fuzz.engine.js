// محرك الاختبار العشوائي
const {JSDOM}=require('jsdom');const fs=require('fs');const crypto=require('crypto');
const file=process.argv[2]||require('path').join(__dirname,'..','..','app','index.html');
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
// ===== fuzz =====
const SEED=+(process.env.SEED||1),NOPS=+(process.env.NOPS||350);let a_=SEED>>>0;const rnd=()=>{a_|=0;a_=a_+0x6D2B79F5|0;let t=Math.imul(a_^a_>>>15,1|a_);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
const ri=(a,b)=>a+Math.floor(rnd()*(b-a+1)),pick=l=>l[ri(0,l.length-1)];
E("S.th=S.th||{}");
// setup
E("nav('party')");['ع1','ع2','ع3'].forEach(n=>{set('ptn',n);click('ptadd')});set('ptn','مورد');set('ptk','s');click('ptadd');
E("nav('mach')");set('agn','مندوب 1');set('agd','3');set('agf','1.5');click('agadd');set('agn','مندوب 2');set('agd','0');set('agf','0');click('agadd');
set('mcn','م1');set('mco','2000');click('mcadd');set('mcn','م2');set('mco','500');click('mcadd');click('msdef');set('msn','خدمة س');set('msf','3');set('msfp','0');set('msc','1');click('msadd');
E("nav('prod')");[['A','a1',10,25,50],['B','b1',40,60,10],['C','c1',3.5,7,100]].forEach(([n,c,co,pr,mn])=>{set('pn',n);set('pc',c);set('pcost',String(co));set('ppr',String(pr));set('pmin','5');click('padd')});
E("nav('pur')");E("S.pr.filter(p=>p.k==='q').map(p=>[p.id,p.cost])").forEach(([id,c])=>{set('pup',id);set('puq','100');set('puc',String(c));click('puadd')});set('pucash','99999');set('pus',E("S.pt.find(p=>p.k==='s').id"));E("cashMv('in',30000,'تمويل','')");click('pugo');
E("S.ct={'5':{send:[{from:0,to:500,m:'fix',v:5,rd:0},{from:500,to:0,m:'k',v:5,rd:5}]}}");
audit('fuzz setup');
const CUS=E("S.pt.filter(p=>p.k==='c').map(p=>p.id)"),AGS=E("S.pt.filter(p=>p.k==='a').map(p=>p.id)"),SUP=E("S.pt.find(p=>p.k==='s').id"),MCS=E("S.mc.map(m=>m.id)"),PRS=E("S.pr.filter(p=>p.k==='q').map(p=>p.id)"),SV=E("S.ms[S.ms.length-1].id");
const profit=()=>E("(function(){var s=0;S.tx.forEach(function(x){if(!x.del&&!x.def)s+=x.com+(x.fc||0)-(x.fee||0)});S.fm.forEach(function(f){s+=f.fee});S.exp.forEach(function(e){s-=e.amt});S.sl.forEach(function(x){s+=x.pf});S.mo.forEach(function(o){s+=o.fee+o.pc});S.mf.forEach(function(m){if(m.k==='adj')s+=m.d;if(m.k==='fund'&&m.fee)s-=m.fee});(S.co||[]).forEach(function(c){if(!c.del)s+=c.c});(S.rc||[]).forEach(function(r){s+=r.d});return s})()");
const defs=E("S.tx.filter(x=>x.def).length");
let capBase=E('capital().total'),pBase=profit();const cons=(m)=>{const d=(E('capital().total')-capBase)-(profit()-pBase);ok(Math.abs(d)<1,'capital conservation after '+m+' drift='+d.toFixed(2))};
const names=[];const op=(n,f)=>{names.push(n);try{f()}catch(e){ok(false,'EXC in '+n+': '+e.message)}audit(n+'#'+names.length);cons(n+'#'+names.length)};
const cashNow=()=>E('S.cash');
const ops={
 sale:()=>{E("nav('pos')");E("CART.l=[]");const p=pick(PRS);for(let i=ri(1,4);i>0;i--)E("posAdd(P("+p+"))");const cu=rnd()<.6?pick(CUS):'';set('pcu',cu);set('pdi',rnd()<.2?String(ri(1,10)):'0');const t=E('posTot()');const tot=typeof t==='object'?(t.tot||t.total||t.t):t;const m=pick(['cash','wal','credit','mix']);set('pwa','0');if(m==='wal'||m==='mix'){set('pww','5');set('pwa',String(Math.round(tot*(m==='wal'?1:.4)*100)/100))}if(m==='credit'||m==='mix'){$('pcash').value=String(Math.round(tot*.3*100)/100);ev($('pcash'),'input')}click('psell');E("gmClose()")},
 ret:()=>{E("S.perm.ret=true");E("nav('pos')");const b=$('psl').querySelectorAll('[data-sr]');if(!b.length)return;b[ri(0,Math.min(b.length-1,3))].click();const i=$('gb').querySelector('input[data-rq]');if(i){i.value='1';const rm=$('g_rm');if(rm&&rnd()<.5)rm.value='credit';click('gok')}else E("gmClose()")},
 pur:()=>{E("nav('pur')");E("PU.l=[]");set('pup',pick(PRS));set('puq',String(ri(1,20)));set('puc',String(ri(3,40)));click('puadd');set('pucash',String(rnd()<.5?0:ri(0,200)));set('pus',rnd()<.7?SUP:'0');click('pugo')},
 vin:()=>{E("voucher("+pick(CUS)+",'in')");set('g_a',String(ri(1,300)));set('g_m',pick(['cash','wallet']));set('g_w','5');click('gok')},
 vout:()=>{E("voucher("+pick(CUS.concat([SUP]))+",'out')");set('g_a',String(ri(1,300)));set('g_m',pick(['cash','wallet']));set('g_w','5');click('gok')},
 exp:()=>{E("nav('exp')");set('ed','بند');set('ea',String(ri(1,100)));click('eadd')},
 send:()=>{const a=ri(10,3000);E("addTx({t:'send',w:5,phone:'01099999999',name:'x',amt:"+a+",com:"+(rnd()<.5?"comAuto(5,'send',"+a+",'')":ri(0,20))+",def:false,fee:"+ri(0,15)+",fb:'"+(rnd()<.5?'c':'s')+"'})")},
 recv:()=>{E("addTx({t:'recv',w:5,phone:'01099999999',name:'x',amt:"+ri(10,3000)+",com:"+ri(0,20)+",def:false,fee:0})")},
 mop:()=>{E("nav('mach')");set('mom',pick(MCS));set('mos',SV);set('moa',String(ri(10,800)));set('mor','R'+names.length);click('mogo')},
 mfund:()=>{E("nav('mach')");set('mfk',pick(['fund','withdraw']));ev($('mfk'),'change');set('mfm',pick(MCS));set('mfa',String(ri(10,1500)));set('mfw','5');click('mfgo')},
 madj:()=>{E("nav('mach')");const m=pick(MCS);set('mfk','adj');ev($('mfk'),'change');set('mfm',m);set('mfa',String(Math.max(0,E('M('+m+').bal')+ri(-50,50))));click('mfgo');if($('aok')&&$('aok').offsetParent!==null||true){try{click('aok')}catch(e){}}},
 agf:()=>{E("nav('mach')");set('mfk','ag');ev($('mfk'),'change');set('mfm',pick(MCS));set('mfag',pick(AGS));const a=ri(100,3000);set('mfa',String(a));set('mfx',String(rnd()<.5?0:ri(0,50)));set('mfpn',String(rnd()<.6?0:ri(0,a)));click('mfgo')},
 agp:()=>{const g=pick(AGS);E("voucher("+g+",'out')");const o=E("Math.max(1,Math.round(agDebt(S.pt.find(p=>p.id=="+g+")).owed))");set('g_a',String(rnd()<.5?o:Math.max(1,Math.floor(o*rnd()))));set('g_m',pick(['cash','wallet']));set('g_w','5');click('gok')},
 link:()=>{E("nav('link')");set('lkwa','5');set('lkwb','6');set('lkpa','01011112222');set('lkpb','01022223333');set('lka',String(ri(50,1500)));set('lkm',pick(['ded','cash']));click('lkgo')},
 co:()=>{E("nav('com')");set('cod','عمولة');set('coph','');set('coa',String(ri(0,3000)));set('coc',String(ri(1,40)));click('cogo')},
 codel:()=>{E("nav('com')");const b=$('col').querySelector('[data-cod]');if(!b)return;b.click();$('af').value='x';click('aok')},
 rc:()=>{E("nav('recon')");const w=pick([5,6]);set('rcw',String(w));set('rcb',String(Math.max(0,Math.round((E('W('+w+').bal')+ri(-30,30))*100)/100)));click('rcgo');if($('askm').classList.contains('on'))click('aok')},
 txdel:()=>{E("nav('tx')");const b=$('list').querySelectorAll('[data-d]');if(!b.length)return;b[ri(0,Math.min(b.length-1,5))].click();if($('askm').classList.contains('on')){$('af').value='x';click('aok')}},
 // 1.4.0: تعديل/إلغاء/استرجاع
 txed:()=>{E("nav('tx')");const b=$('list').querySelectorAll('[data-ed]');if(!b.length)return;b[ri(0,Math.min(b.length-1,5))].click();if(!$('gmod').classList.contains('on'))return;if(!$('g_am').disabled)set('g_am',String(ri(10,3000)));if(!$('g_cm').disabled)set('g_cm',String(ri(0,25)));if($('g_fe')&&!$('g_fe').disabled)set('g_fe',String(ri(0,15)));set('g_why','fz');click('gok');if($('gmod').classList.contains('on'))click('gno')},
 exped:()=>{E("nav('exp')");const b=$('elist').querySelectorAll('[data-ee]');if(!b.length)return;b[ri(0,Math.min(b.length-1,4))].click();set('g_ea',String(ri(1,150)));set('g_why','fz');click('gok');if($('gmod').classList.contains('on'))click('gno')},
 expdel:()=>{E("nav('exp')");const b=$('elist').querySelectorAll('[data-e]');if(!b.length)return;b[ri(0,Math.min(b.length-1,4))].click();if($('askm').classList.contains('on')){$('af').value='fz';click('aok')}},
 cmx:()=>{E("nav('cashmv')");const b=$('cmlist').querySelectorAll('[data-cmx]');if(!b.length)return;const id=+b[ri(0,b.length-1)].getAttribute('data-cmx');$('cmlist').querySelector('[data-cmx="'+id+'"]').click();if($('askm').classList.contains('on')){$('af').value='fz';click('aok')}if(E("!!(S.cm.find(m=>m.id=="+id+")||{}).cx"))capBase-=E("S.cm.find(m=>m.id=="+id+").d")},
 vcx:()=>{const p=pick(CUS.concat([SUP]));E("nav('party')");E("PT.sel="+p+";ptv()");const b=$('ptd2').querySelectorAll('[data-vcx]');if(!b.length)return;b[ri(0,b.length-1)].click();if($('askm').classList.contains('on')){$('af').value='fz';click('aok')}},
 mox:()=>{E("nav('mach')");const b=$('mol').querySelectorAll('[data-mox]');if(!b.length)return;b[ri(0,Math.min(b.length-1,4))].click();if($('askm').classList.contains('on')){$('af').value='fz';click('aok')}},
 binres:()=>{E("nav('set')");E("binUi()");const b=$('binl').querySelectorAll('[data-bb]');if(!b.length)return;b[ri(0,b.length-1)].click()},
 topup:()=>{const a=ri(500,5000);E("cashMv('in',"+a+",'تمويل','')");capBase+=a},
};
const keys=Object.keys(ops);
for(let i=0;i<NOPS;i++){const k=pick(keys);op(k,ops[k])}
const cnt={};names.forEach(n=>cnt[n]=(cnt[n]||0)+1);
const done={sales:E('S.sl.filter(s=>!s.ret).length'),rets:E('S.sl.filter(s=>s.ret).length'),tx:E('S.tx.length'),mo:E('S.mo.length'),agf:E("S.mf.filter(x=>x.ag).length"),lk:E("S.tx.filter(x=>x.lk&&!x.del).length"),co:E('(S.co||[]).length'),rc:E('(S.rc||[]).length'),ed:E('S.tx.filter(x=>x.eh).length'),bin:E('(S.bin||[]).length'),cx:E('S.cm.filter(m=>m.cx).length+S.vc.filter(v=>v.cx).length'),vch:E('S.vc.length'),pu:E('S.pu.length')};
console.log('seed',SEED,'ops',JSON.stringify(cnt),'effective',JSON.stringify(done));
ok(done.sales>5&&done.tx>5&&done.mo>3&&done.agf>3&&done.vch>5&&done.pu>3&&done.lk>3&&done.co>3&&done.rc>3&&done.ed>2&&done.cx>5,'fuzz exercised the flows');
// persistence roundtrip
const snap=E('JSON.stringify(S)');E("S=JSON.parse("+JSON.stringify(snap)+");render()");audit('roundtrip');
E("nav('rep')");['all','agents','cap','parties','mach','sales','bal'].forEach(t=>{set('rt',t);click('rgo');ok($('rout').innerHTML.length>10,'report '+t)});
ok(errs.length===0,'runtime errors '+errs.join('|'));console.log(fail?'FUZZ FAILED '+fail:'FUZZ PASSED seed '+SEED);process.exit(fail?1:0)})();
