// اختبار عشوائي: 3 seeds × 350 عملية، بعد كل عملية auditData()==[] وحفظ رأس المال (الفرق = الأرباح فقط)
const {spawnSync}=require('child_process');let bad=0;
for(const seed of [1,2,3]){const r=spawnSync(process.execPath,[require('path').join(__dirname,'lib','fuzz.engine.js')],{env:Object.assign({},process.env,{SEED:String(seed),NOPS:'480'}),encoding:'utf8'});process.stdout.write(r.stdout||'');if(r.status!==0){bad++;process.stdout.write(r.stderr||'')}}
console.log(bad?'FUZZ FAILED':'FUZZ ALL SEEDS PASSED');process.exit(bad?1:0);
