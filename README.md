# Cash Tech – نسخة الديسكتوب (ويندوز 7 / 8 / 10 / 11)

مبنية بـ Electron 22.3.27، وهو **آخر إصدار بيدعم ويندوز 7**. بتتبني بنسختين: **32-bit (ia32)** و**64-bit (x64)**.

## ١) رفع المشروع على GitHub
1. اعمل حساب على github.com (لو معندكش) ثم سجّل دخول.
2. اضغط علامة **+** فوق على اليمين ← **New repository**.
3. Repository name: `cash-tech-desktop`. اختار Private أو Public. **متحطش** README ولا .gitignore. اضغط **Create repository**.
   - Public: بناء مجاني بلا حد. Private: فيه حد شهري مجاني لدقايق البناء، والبناء الواحد حوالي 10–15 دقيقة على ويندوز.
4. فك ضغط الزيب على جهازك. هتلاقي: `package.json` و`main.js` و`README.md` و`.gitignore` ومجلدين `app` و`build` ومجلد مخفي `.github`.

### الطريقة (أ): من المتصفح بدون أي برامج
5. في صفحة المستودع اضغط **uploading an existing file**.
6. اسحب وارمي: `package.json` و`main.js` و`README.md` و`.gitignore` ومجلد `app` ومجلد `build`. استنى لحد ما كل الملفات تظهر، وانزل لتحت واضغط **Commit changes**.
7. المجلد المخفي `.github` ساعات بيتخطاه السحب، فاعمله يدوي: اضغط **Add file ← Create new file**، وفي خانة الاسم اكتب بالظبط `.github/workflows/build.yml` (كل شرطة مايلة بتعمل مجلد). افتح الملف `build.yml` من الزيب بالنوت باد، انسخ كل محتواه والصقه هنا، واضغط **Commit changes**.

### الطريقة (ب): بـ Git من الكمبيوتر
5. نزّل Git من git-scm.com وثبّته. افتح CMD جوّه مجلد المشروع واكتب:
```
git init
git add .
git commit -m "first version"
git branch -M main
git remote add origin https://github.com/اسم-حسابك/cash-tech-desktop.git
git push -u origin main
```
GitHub هيطلب تسجيل دخول من المتصفح (أو Personal Access Token بدل الباسورد).

## ٢) تشغيل البناء
1. افتح تبويب **Actions** في المستودع. لو ظهر زرار **I understand my workflows, go ahead and enable them** اضغطه.
2. من القايمة الشمال اختار **Build Windows** ثم **Run workflow** ثم **Run workflow** الأخضر.
3. استنى 10–15 دقيقة لحد ما يظهر علامة ✅ خضراء.

## ٣) التحميل
- **أ) من Artifacts:** افتح التشغيل الناجح، انزل لـ **Artifacts** وحمّل `CashTech-Windows`. فك الضغط. هتلاقي 4 ملفات:
  - `CashTech-Setup-1.0.0-ia32.exe` و`CashTech-Setup-1.0.0-x64.exe` (ملف تثبيت)
  - `CashTech-Portable-1.0.0-ia32.exe` و`CashTech-Portable-1.0.0-x64.exe` (بدون تثبيت، تنفع على فلاشة)
- **ب) من Releases (رابط دائم):** **Releases ← Draft a new release ← Choose a tag**، اكتب `v1.0.0` واختار **Create new tag**، ثم **Publish release**. البناء هيشتغل لوحده ويرفع الملفات على صفحة الإصدار.

## ٤) أي ملف أختار؟
- **ويندوز 7 أو جهاز 2 رام:** اختار **ia32**. بيشتغل على 32 و64 بت وأخف.
- لو عايز تعرف نوع ويندوز: كليك يمين على Computer ← Properties ← System type.
- **Setup** يثبّت ويعمل اختصار على سطح المكتب. **Portable** يشتغل مباشرة بدون تثبيت.

## ٥) على ويندوز 7
- لازم **Service Pack 1** ومعاه تحديثات ويندوز. لو ظهرت رسالة عن ملف DLL ناقص (api-ms-win-crt...) نزّل تحديث **KB2999226** أو Visual C++ Redistributable 2015-2022.
- متصفح الجهاز القديم غالباً مش هيفتح GitHub. نزّل الملف من جهاز تاني وانقله بفلاشة.
- لو ظهرت **Windows protected your PC**: اضغط **More info ← Run anyway** (لأن البرنامج مش موقّع رقمياً).

## ٦) بعد التشغيل
- الدخول التجريبي: المدير **1234**، الموظف **0000**. **غيّر الـ PIN من الإعدادات فوراً.**
- البيانات محفوظة في `%APPDATA%\CashTech`. انسخ المجلد ده كنسخة احتياطية. إلغاء التثبيت **مبيمسحش** البيانات.
- لو الجهاز ضعيف جداً: افتح `app/index.html` في Chrome/Firefox كحل طوارئ (بس البيانات هتبقى في المتصفح مش في البرنامج).

## ٧) تحديث البرنامج
استبدل `app/index.html` بالنسخة الجديدة، غيّر `version` في `package.json` (مثلاً 1.0.1)، اعمل Commit، وشغّل **Build Windows** تاني.

## ٨) لو البناء فشل
افتح Actions ← التشغيل الأحمر ← الخطوة الي عليها ✖ ← انسخ آخر 30 سطر وابعتهم.
