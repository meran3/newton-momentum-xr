# تراخيص المجسمات المستخدمة

تاريخ التحقق: 2026-10-31 (أُضيفت خمسة نماذج في 2026-11-01)

| الملف في المشروع | المصدر | الترخيص | إثبات الترخيص | التعديلات |
|---|---|---|---|---|
| `fume_hood.glb` | Innerscene — https://www.innerscene.com/tools/library/3d-parts/fume-hood-d4a0e6a9 | **CC0 1.0 Universal** | مضمّن في حقل `asset.copyright` داخل الملف نفسه: «Authored by Innerscene Corp (innerscene.com). Public domain: dedicated under CC0 1.0 Universal …» | الخامات صُغّرت إلى WebP ≤ 1024 px؛ في التشغيل: الزجاج الأمامي يتحرك بمنطق التجربة، وتُغطّى شاشة تدفق الهواء المطبوعة |
| `test_tubes_rack.glb` | Innerscene — https://www.innerscene.com/tools/library/3d-parts/test-tubes-with-rack-8152eeb6 | **CC0 1.0 Universal** | مضمّن في `asset.copyright` داخل الملف (النص نفسه) | حُذفت الأنابيب التسعة والسوائل والسدادات وعلامات الأنابيب؛ بقي الحامل فقط |
| `graduated_cylinder.glb` | Grab3D — https://grab3d.com/models/props/graduated-cylinder/ | **CC0 1.0 Universal** | (1) صفحة النموذج: «CC0 1.0 · public domain» و«Free under CC0 for personal and commercial use, no attribution». (2) صفحة الترخيص https://grab3d.com/license/ : كل النماذج مُهداة إلى الملك العام بموجب CC0 1.0؛ مسموح الاستخدام التجاري والتعديل وإعادة التوزيع؛ لا يلزم ذكر المصدر؛ لا يجوز الإيحاء بتأييد Grab3D؛ CC0 لا يشمل العلامات التجارية/البراءات. (3) https://grab3d.com/dl/graduated-cylinder/LICENSE.txt : «CC0 1.0 Universal Public Domain Dedication … Grab3D has waived all copyright and related or neighboring rights» — منشور من ألمانيا. (4) https://grab3d.com/dl/graduated-cylinder/manifest.json : ‎license CC0-1.0، أُنشئ 2026-10-26، ضمن «Cozy Science Lab Kit»، مخبار 100 mL بارتفاع 25.6 cm | حُذف السائل الجاهز؛ في التشغيل يُصغَّر منتظمًا إلى ارتفاع المخبار الحالي (≈ 0.52) وتُزال علامات التدريج المطبوعة لمخبار 100 mL، ويُستخدم تدريج 10 mL المعاير |
| `gas_cylinder.glb` | Alexander Troianovskyi — https://sketchfab.com/3d-models/gas-cylinder-63476db1a763402c94a8acfc92dc98e0 | **CC BY 4.0** | مضمّن في `asset.extras.license` داخل الملف الأصلي | الخامات WebP ≤ 1024 px (34.8MB → 0.47MB)؛ يحل محل الأسطوانة المبنية برمجيًا قرب خزانة الغازات |
| `microscope.glb` | VeeRuby Technologies — https://sketchfab.com/3d-models/microscope-2435e338bf7541a4b919e53df50eeeea | **CC BY 4.0** | مضمّن في `asset.extras.license` | خامات WebP ≤ 1024 px؛ شكل «المنظار الجزيئي» في المشهد 1 (النقر وخروج الأيونات من الكود) |
| `waste_bins.glb` | 3dassets.dev — «Waste Bin Set» | **CC0 1.0** | الملف لا يحمل ترخيصًا مضمّنًا؛ بيان الناشر في https://github.com/3dassets-dev/3dassets : «Every asset on the site is CC0 1.0» | دون تعديل هندسي؛ تُضاف لافتتا «نفايات كيميائية» و«زجاج مكسور» من الكود |
| `lab_coat_rack.glb` | 3dassets.dev — «Lab Coat Rack» (a089e3) | **CC0 1.0** | الملف بلا بيانات ترخيص (صُدّر من Three.js)؛ أكدت المستخدمة أن مصدره 3dassets.dev، وبيان الناشر: «Every asset on the site is CC0 1.0» | يُستخدم المعطف فقط معلّقًا على حامل محطة السلامة (575 مضلعًا، 63KB)؛ النقر والارتداء من الكود |

ملاحظات:
- غياب نص الترخيص داخل ملف المخبار (GLB) لا يعني غيابه؛ الترخيص موثق في صفحة Grab3D الرسمية وملف LICENSE.txt وmanifest.json أعلاه.
- اطُّلع على صفحات Grab3D عبر أداة جلب الويب (الوصول المباشر من الطرفية محجوب). صفحات Innerscene لم تُفتح من بيئة العمل؛ الإثبات هو النص المضمّن في الملفين.
- الإفصاح في manifest Grab3D: الهندسة والخامات مبنية إجرائيًا بسكربتات Blender؛ لم يُنشئها نموذج توليدي مباشرة (ساعد مساعد برمجة في كتابة السكربتات).
- لم يُستخدم: `Laboratory_Glassware_Bundle_Part_1.blend` و`Stirring_Round_Bottom_Flask.zip` (خارج القائمة المعتمدة، ولا دور لهما في البروتوكول).
- نماذج CC BY 4.0 تتطلب نسبة العمل لمؤلفه: الإسناد معروض في شاشة البداية («حقوق النماذج ثلاثية الأبعاد») مع رابط الترخيص والإشارة إلى التعديل.
- لم يُستخدم (2026-11-01): `fume_cupboards.glb` (CC BY-**NC** 4.0 — يمنع الاستخدام التجاري، والخزانة الحالية CC0)، `the_3d_periodic_table.glb` (151,838 مضلعًا و491 شبكة — ثقيل على Quest؛ الجدول الدوري الجداري الحالي باقٍ)، `large_tube_and_rack.glb` و`glass_graduated_cylinders_set.glb` و`chemistry_bottles.glb` و`lab_glassware.glb` (مكررة للأدوات التفاعلية أو أدوات إضافية مستبعدة في السكربت؛ كلها CC BY 4.0).
- لم يُستخدم أيضًا: `glasses.glb` (CC BY 4.0) — نظارة سلامة مفتوحة الجوانب، تخالف وصف «نظارة محكمة حول العينين» المطلوب للمحاليل الكيميائية في المحتوى؛ بقيت النظارة الكيميائية المبنية برمجيًا. و`lab_coat.glb` (رخصة Sketchfab Standard) — الملف شكل نصي مسطح (عمق 0، 667 مضلعًا) لا معطف؛ استُبدل به `lab_coat_rack.glb`.
- أُزيلت (2026-11-01): `storage_cabinet.glb` — خزانة تخزين فارغة بلا دور في السكربت (زينة فقط).
