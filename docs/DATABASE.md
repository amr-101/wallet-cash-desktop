# توثيق قواعد البيانات

## 1) البرنامج (ملف `cashtech-data.json`)
JSON واحد، `S`: `cash`, `wallets[]` (id, type, name, phone, bal, open, adj, lim{sd,rd,sm,rm}, u0{ts,sd,rd,sm,rm}, demo), `tx[]` (id, t send|recv, w, phone, name, amt, com, fee, def, settled, stAt, src, ref, ts, sh, u, del, demo), `exp[]`, `cm[]` (حركات كاش، k in|out|adj، d موقّع), `fm[]` (تغذية/تحويل بين محافظ), `shifts[]`, `shift`, `users[]` (id, name, role, salt, h=PBKDF2-SHA256 150k, alg='p2', rc, fails, lock, on), `log[]` (سجل التدقيق), `th` (حدود التنبيهات), `set` (قاعدة العمولة), `trialStart`, `demo`, `demoCash`, `led`.
- `license.json` + `appData/CashTechLic/state.json` (خارج ملف البيانات): حالة الترخيص (بداية التجربة، آخر تاريخ شوهد، الأكواد المستخدمة، الكود الحالي، أيام تمديد التجربة) + نسخة ثالثة داخل البيانات `licState`. `device.json`: رقم الجهاز.
- المبالغ بتتقرّب لخانتين عند كل حفظ (`r2`). «فحص سلامة البيانات» بيقارن الكاش وأرصدة المحافظ بمجموع الحركات.
- كل نسخة احتياطية = نسخة كاملة من `cashtech-data.json`.

## 2) الترخيص
مفيش سيرفر. الأكواد موقّعة ECDSA P-256 وبتتحقق من المفتاح العام المدمج في البرنامج.

## schema v2 (1.2.7+)
راجع `DEVELOPMENT_PROGRESS.md` ← «نموذج البيانات». الترقية من v1 تتم تلقائيًا عند التشغيل (إنشاء المصفوفات الجديدة) مع نسخة احتياطية `before-schema-2`.
