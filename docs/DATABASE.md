# توثيق قواعد البيانات

## 1) البرنامج (ملف `cashtech-data.json`)
JSON واحد، `S`: `cash`, `wallets[]` (id, type, name, phone, bal, open, adj, lim{sd,rd,sm,rm}, u0{ts,sd,rd,sm,rm}, demo), `tx[]` (id, t send|recv, w, phone, name, amt, com, fee, def, settled, stAt, src, ref, ts, sh, u, del, demo), `exp[]`, `cm[]` (حركات كاش، k in|out|adj، d موقّع), `fm[]` (تغذية/تحويل بين محافظ), `shifts[]`, `shift`, `users[]` (id, name, role, salt, h=PBKDF2-SHA256 150k, alg='p2', rc, fails, lock, on), `log[]` (سجل التدقيق), `th` (حدود التنبيهات), `set` (قاعدة العمولة), `trialStart`, `demo`, `demoCash`, `led`.
- `license.json` (جنب الملف ده): توكن الترخيص الموقّع + بداية التجربة + آخر وقت شوهد.
- المبالغ بتتقرّب لخانتين عند كل حفظ (`r2`). «فحص سلامة البيانات» بيقارن الكاش وأرصدة المحافظ بمجموع الحركات.
- كل نسخة احتياطية = نسخة كاملة من `cashtech-data.json`.

## 2) سيرفر الترخيص (`license-server/data/db.json`)
`customers[]` (id, name, phone, address, business, notes, registeredAt, branches[]), `licenses[]` (id, customerId, branchId, codeHash=HMAC, fee, days, status, issuedAt, activatedAt, expiresAt, fingerprint, note), `events[]` (سجل كل ترخيص), `trials{fingerprint:{start}}`, `recovery[]`, `admin` (scrypt), `secret`.
لا يُخزّن كود التفعيل نفسه، فقط HMAC له.
