# توثيق قواعد البيانات

## 1) البرنامج (ملف `cashtech-data.json`)
JSON واحد، `S`: `cash`, `wallets[]` (id, type, name, phone, bal, open, adj, lim{sd,rd,sm,rm}, u0{ts,sd,rd,sm,rm}, demo), `tx[]` (id, t send|recv, w, phone, name, amt, com, fee, fc (رسوم دفعها العميل، 1.3.7+), def, settled, stAt, src, ref, ts, sh, u, del, demo), `exp[]`, `cm[]` (حركات كاش، k in|out|adj، d موقّع), `fm[]` (تغذية/تحويل بين محافظ), `shifts[]`, `shift`, `users[]` (id, name, role, salt, h=PBKDF2-SHA256 150k, alg='p2', rc, fails, lock, on), `log[]` (سجل التدقيق), `th` (حدود التنبيهات), `set` (قاعدة العمولة الأساسية), `ct` (شرائح العمولة 1.3.7+: `{walletId|"0": {send|recv: [{from,to,m:fix|k|pct,v,rd}]}}`), `fbd` (رسوم الشبكة افتراضيًا: s محل / c عميل), `trialStart`, `demo`, `demoCash`, `led`.
- `license.json` + `appData/CashTechLic/state.json` (خارج ملف البيانات): حالة الترخيص (بداية التجربة، آخر تاريخ شوهد، الأكواد المستخدمة، الكود الحالي، أيام تمديد التجربة) + نسخة ثالثة داخل البيانات `licState`. `device.json`: رقم الجهاز.
- المبالغ بتتقرّب لخانتين عند كل حفظ (`r2`). «فحص سلامة البيانات» بيقارن الكاش وأرصدة المحافظ بمجموع الحركات.
- كل نسخة احتياطية = نسخة كاملة من `cashtech-data.json`.

- 1.3.8: `tx` فيها `bb/ba` (رصيد المحفظة قبل/بعد)، `sb/sd/smsid/rcd` (رصيد رسالة الـSMS والفرق والتسوية)، `lk` (سحب+إيداع مربوط). `wm` فيها `bb/ba`. جديد: `rc[]` مطابقات الأرصدة، `co[]` عمولات بدون محفظة، `roles[]` أدوار مخصصة و`users[].rid`. سعة `log` بقت 5000.
- 1.3.7: العميل في `pt` ممكن يكون عليه `sc` = عمولة خاصة `{m,v,rd,d:both|send|recv}`. أثر الكاش للتحويل = amt + com + fc (`cd()`)، والربح = com + fc − fee (`txp()`).

## 2) الترخيص
مفيش سيرفر. الأكواد موقّعة ECDSA P-256 وبتتحقق من المفتاح العام المدمج في البرنامج.

## schema v2 (1.2.7+)
راجع `DEVELOPMENT_PROGRESS.md` ← «نموذج البيانات». الترقية من v1 تتم تلقائيًا عند التشغيل (إنشاء المصفوفات الجديدة) مع نسخة احتياطية `before-schema-2`.
