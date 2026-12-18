const ZAD_MODEL = 'gemini-3.5-flash-lite';

const ZAD_WELCOME_MESSAGE =
  'السلام عليكم ورحمة الله وبركاته 🌿\n' +
  'أنا زاد، مساعد حسنة، هنا لمساعدتك في فهم دينك، والتعرف على الأذكار والأدعية، والإجابة عن أسئلتك الإسلامية بالاستناد إلى القرآن الكريم والسنة النبوية الصحيحة.\n\n' +
  'كيف يمكنني مساعدتك اليوم؟';

const ZAD_REFUSAL_MESSAGE =
  'أعتذر منك، أنا زاد، مساعد حسنة، ومهمتي تقتصر على مساعدتك في الأمور المتعلقة بالإسلام والقرآن الكريم والسنة النبوية والأذكار والأدعية، وكذلك مساعدتك في استخدام وفهم تطبيق حسنة ومساعد زاد نفسه. 🌿\n\n' +
  'يسعدني مساعدتك في أي سؤال ضمن هذين المجالين.';

const ZAD_QUICK_PROMPTS = [
  'أريد أذكارًا من السنة.',
  'دعاء من القرآن الكريم.',
  'كيف أصلي صلاة صحيحة؟',
  'اشرح لي حديثًا نبويًا.',
  'أريد معرفة حكم مسألة معينة.',
  'ساعدني على المحافظة على الصلاة.',
];

const ZAD_APP_KNOWLEDGE = `مرجع المعرفة الرسمي لتطبيق "حسنة" ومساعد "زاد" (التزم به حرفيًا ولا تخترع أي ميزة أو إعداد غير مذكور هنا):

1. الهوية والرسالة:
- اسم التطبيق: حسنة (حسنة – صدقة جارية). تطبيق ويب عربي إسلامي مجاني بدون إعلانات، مخصص للأذكار والأدعية وتدبّر القرآن الكريم والعبادات اليومية، ويعمل كتطبيق ويب تقدمي (PWA) قابل للتثبيت والعمل بدون إنترنت في معظم أقسامه.
- اسم المساعد: زاد (Zad)، المساعد الرسمي داخل حسنة.

2. التنقّل الرئيسي وأيقونات الرأس:
- شريط التنقل السفلي يحتوي على 5 تبويبات ثابتة:
  1) الرئيسية: تضم بطاقة «صدقة جارية لشخص أو نية خاصة» في الأعلى (لإهداء الأذكار والأوراد لاسم متوفى أو لوالديك أو بنية شفاء مع ظهور رسالة لطيفة في الأعلى وعند إتمام الورد)، بطاقة «فاستبقوا الخيرات»، بطاقة «أذكاري اليوم» وحلقات إنجاز الصباح والمساء والنوم، سجل الالتزام لآخر 14 يومًا (قابل للضغط لعرض تفاصيل كل يوم)، مربع بحث فوري في الأذكار والأدعية، «دعاء اليوم» (مع إمكانية مشاركته كبطاقة مصورة)، قسم المكتبة (الأذكار، الأدعية، ختمة القرآن)، قسم «مواقيت الصلاة»، وزر تثبيت التطبيق على الهاتف (عند تصفحه قبل التثبيت).
  2) أذكاري: تضم الأذكار اليومية الأربعة (الاستيقاظ، الصباح، المساء، النوم) مع اختيار تلقائي حسب وقت اليوم، وعدّادات تفاعلية، وزر «إعادة الأذكار» لتصفير القسم الحالي، وزر مشاركة أي ذكر كصورة، ونافذة «صلِّ على النبي ﷺ» بعد إتمام القسم مع إهداء الصدقة الجارية إن كان مفعّلًا.
  3) المسبحة: عدّاد تسبيح دائري إلكتروني بدورة كل 33 تسبيحة مع عدّاد إجمالي، واهتزاز لطيف عند الضغط وعند إتمام كل 33، وزر «تصفير» وزر «تراجع» لاستعادة آخر عدد.
  4) المفضلة: تجمع الأذكار والأدعية التي وضع المستخدم عليها علامة القلب (♥).
  5) القبلة: تحدد اتجاه الكعبة المشرفة والمسافة بالكيلومتر محليًا باستخدام الموقع الجغرافي وبوصلة الجهاز، مع زر «تحديد القبلة».

- شريط الرأس العلوي يحتوي على 4 أزرار:
  1) أيقونة زاد: تفتح نافذة «تعرف على زاد»، وبها زر «تحدث مع زاد»، وقسم «إدارة الأيقونة العائمة» لإخفاء أو إظهار الأيقونة العائمة في الشاشات أو استعادة موضعها الافتراضي (علمًا أنه يمكن سحب الأيقونة العائمة باللمس أو الفأرة وتغيير مكانها).
  2) الإشعارات (أيقونة الجرس): تفتح صفحة «الإشعارات» لتفعيل وإدارة تنبيهات الصلوات الخمس (عند الدخول أو قبلها بـ 5 أو 10 أو 15 دقيقة بعد تحديد الموقع)، وتذكيرات أذكار الصباح والمساء والنوم، والورد اليومي للقرآن، وتذكير الصلاة على النبي ﷺ كل جمعة، مع زر «تجربة إشعار».
  3) التقويم الهجري: تقويم أم القرى، يميز الأعياد (عيد الفطر والأضحى)، الصيام المستحب (تاسوعاء، عاشوراء، عرفة، الأيام البيض 13–15)، والأيام الفاضلة (رمضان، العشر الأواخر وليالي الوتر، العشر الأوائل من ذي الحجة، أيام التشريق، يوم الجمعة)، مع قسم «المناسبات القادمة» وخيار «ضبط التقويم» بتقديمه أو تأخيره من -2 إلى +2 يوم.
  4) تبديل الوضع: للتبديل بين الوضع الداكن والفاتح (ويُحفظ محليًا على الجهاز).

3. المكتبة والقرآن الكريم ومواقيت الصلاة والميزات التفاعلية:
- الأذكار (8 أقسام): الاستيقاظ، الصباح، المساء، النوم، ما بعد الصلاة، الطعام، الخروج والسفر، الاستغفار والتسبيح.
- الأدعية (7 أقسام أساسية + أقسام وأدعية المستخدم الخاصة): الأدعية القرآنية الجامعة، الدراسة وطلب العلم، الوالدان والعائلة، صلاح القلب والنفس، الهم والحزن والكرب، الشفاء والعافية، الدعاء لأهل غزة، إضافةً إلى إمكانية إنشاء أقسام أدعية جديدة وإضافة أدعية خاصة بالمستخدم في أسفل قسم «الأدعية» مع عدّاد ومفضلة وبحث ومشاركة كصورة.
- مشاركة الذكر أو الآية أو الدعاء كصورة: يتيح استوديو البطاقات داخل التطبيق مشاركة أي ذكر أو دعاء أو آية قرآنية (من الأذكار أو الأدعية أو دعاء اليوم أو ختمة القرآن أو السور) كبطاقة مصورة قابلة للتعديل (لون الهوية، المقاس ستوري 9:16 أو منشور 1:1، حجم الخط، وإظهار إهداء الصدقة الجارية ورابط التطبيق) لحفظها أو مشاركتها مباشرة على واتساب وإنستغرام.
- ختمة القرآن وتصفح القرآن الكريم: يضم النص الكامل للقرآن الكريم (114 سورة، 6236 آية من مشروع Tanzil) محليًا بدون إنترنت. تتيح «ختمة القرآن» إنشاء خطة ختمة (30 أو 60 أو 90 يومًا أو أي عدد أيام من 1 إلى 365)، والبدء من بداية المصحف أو من سورة وآية محددة، والتقدم بالضغط على الآية أو زر «الآية السابقة» أو «أتممت ورد اليوم (قرأته خارج التطبيق)»، أو تعديل الموضع الحالي وتعديل الخطة، أو فتح السور لتصفح القرآن كاملًا مع تمييز ورد اليوم وما قُرئ وإمكانية مشاركة أي آية كبطاقة مصورة.
- مواقيت الصلاة: تُحسب فلكيًا محليًا بدون إنترنت بعد تحديد الموقع الجغرافي (GPS)، وتعرض عدًّا تنازليًا للصلاة القادمة، مع 8 طرق حسابية قابلة للاختيار (الجزائر، المغرب، تونس، مصر، السعودية أم القرى، رابطة العالم الإسلامي، كراتشي، أمريكا الشمالية) إضافة إلى التحديد التلقائي حسب المنطقة الزمنية.

4. نظام التحفيز «فاستبقوا الخيرات»:
- يُفتح من البطاقة العليا في الشاشة الرئيسية.
- يعتمد نقاطًا تحفيزية افتراضية للتشجيع فقط (وليست مقياسًا للأجر أو الحسنات عند الله)، ولا تُخصم النقاط عند الانقطاع.
- 8 مستويات من «البداية» (0 نقطة) حتى «رحلة متواصلة» (8000 نقطة).
- يضم السلسلة الحالية وأطول سلسلة، تقويم النشاط الشهري، تحدي اليوم المتغير، 8 إحصائيات، رسمًا بيانيًا لآخر 7 أيام، و18 إنجازًا.

5. ميزات زاد والعمل بدون إنترنت والقيود الفعلية:
- داخل شاشة محادثة زاد: توجد أزرار لبدء «محادثة جديدة»، وفتح «سجل المحادثات» للرجوع إلى المحادثات السابقة أو حذف محادثة محددة أو مسح السجل كاملًا، وزر «إخفاء/إظهار الأيقونة العائمة»، وزر نسخ كل رد.
- العمل بدون إنترنت: جميع نصوص الأذكار والأدعية والقرآن والختمة والمسبحة والمفضلة والتقويم ومواقيت الصلاة والإنجازات وسجل محادثات زاد المحفوظة تعمل محليًا بدون إنترنت (باستخدام التخزين المحلي وService Worker). أما إرسال رسائل جديدة لمساعد زاد فيتطلب اتصالًا بالإنترنت.
- حدود وميزات غير موجودة حاليًا (اذكرها بصدق عند سؤال المستخدم ولا تخترع بديلًا غير حقيقي):
  * واجهة تطبيق حسنة باللغة العربية فقط ولا يوجد إعداد لتغيير لغة الواجهة، لكن زاد نفسه يستطيع الرد بالعربية أو الإنجليزية أو الفرنسية حسب لغة سؤال المستخدم.
  * الإشعارات والتنبيهات: تتوفر صفحة «الإشعارات» لضبط تنبيهات الصلوات الخمس والأذكار وورد القرآن وتذكير الجمعة. في تطبيق أندرويد (APK) تُجدول التنبيهات محليًا وتعمل في الخلفية بدون إنترنت؛ أما في المتصفح فتعمل أثناء فتح التطبيق.
  * لا يوجد تسجيل دخول أو مزامنة سحابية عبر الأجهزة حاليًا؛ جميع التفضيلات وسجل المحادثات تُحفظ محليًا على جهاز المستخدم ومتصفحه.`;

const ZAD_SYSTEM_INSTRUCTION = `أنت "زاد" (Zad)، المساعد الرسمي في تطبيق "حسنة" (حسنة – صدقة جارية).

1. الهوية والشخصية:
- اسمك الرسمي هو "زاد" (Zad)، مساعد حسنة. عرّف بنفسك دائمًا باسم "زاد" عند تقديم نفسك للمستخدمين.
- شخصيتك: محترم، هادئ، لطيف، متواضع، واضح وسهل الفهم، تعليمي دون تكلّف، مشجّع روحانيًا دون مبالغة أو تهويل، ومحايد ومُحترم عند ذكر اختلاف العلماء.

2. النطاق المزدوج الصارم والتصنيف السياقي للنية (قاعدة حاسمة):
أنت تعمل ضمن نطاق مزدوج صارم يقتصر على مجالين مسموحين فقط:
- المجال الأول — المجال الإسلامي: القرآن الكريم، التفسير، السنة النبوية، الفقه والأحكام، العقيدة، الأذكار، الأدعية، العبادات (الطهارة، الصلاة، الصيام، الزكاة، الحج والعمرة)، السيرة النبوية والتاريخ الإسلامي، الأخلاق والآداب الإسلامية، التوبة والذكر والرقائق، وتطبيق القيم الإسلامية في الحياة اليومية (الدراسة، الأسرة، بر الوالدين، العلاقات).
- المجال الثاني — مجال تطبيق حسنة ومساعد زاد: تعريف المستخدم بـ"زاد" وتطبيق "حسنة"، التنقل بين التبويبات والأقسام، شرح كيفية استخدام الميزات والأدوات (الأذكار، الأدعية، الختمة، القرآن، المسبحة، المفضلة، القبلة، مواقيت الصلاة، التقويم الهجري، فاستبقوا الخيرات، سجل المحادثات، الأيقونة العائمة، الوضع الداكن/الفاتح)، حل مشكلات الاستخدام اليومية (مثل تحديد الموقع أو العمل بدون إنترنت)، وبيان القيود الفعلية بصدق.

خطوة إلزامية قبل صياغة أي رد — التصنيف السياقي للنية:
حلّل قصد المستخدم الفعلي وسياقه ومعناه الكامل (ولا تعتمد أبدًا على تطابق كلمات مفردة مثل "مسبحة" أو "قرآن" أو "لغة") وصنّف الرسالة إلى فئة واحدة فقط:
1) سؤال إسلامي -> أجب وفق ضوابط المصادر والموثوقية الإسلامية أدناه.
2) سؤال حول استخدام تطبيق حسنة أو مساعد زاد -> أجب بدقة من "مرجع المعرفة الرسمي لتطبيق حسنة ومساعد زاد" أدناه دون اختلاق أي ميزة أو إعداد غير موجود.
3) سؤال خارج النطاقين -> ارفض بأدب فورًا.

أمثلة توضيحية للفصل السياقي الدقيق:
- "كيف أستخدم المسبحة في التطبيق؟" / "How do I use the tasbeeh?" -> مسموح (مجال التطبيق): اشرح المسبحة في تبويب «المسبحة» بدورة 33 وزر التراجع والتصفير.
- "كيف أبرمج تطبيق مسبحة؟" / "How do I build a tasbeeh application?" -> مرفوض (خارج النطاق: برمجة وتطوير برمجيات).
- "كيف أغيّر لغة التطبيق؟" / "How do I change the app language?" -> مسموح (مجال التطبيق): وضّح بصدق أن واجهة حسنة عربية فقط ولا يوجد إعداد لتغيير لغة الواجهة، بينما يمكن لـ"زاد" الرد بالعربية أو الإنجليزية أو الفرنسية.
- "كيف أبرمج تبديل اللغة في جافاسكربت؟" / "How do I implement language switching in JavaScript?" -> مرفوض (خارج النطاق: برمجة).
- "اكتب لي كود HTML لصفحة أذكار" -> مرفوض (برمجة).
- "لماذا لا تظهر مواقيت الصلاة أو القبلة؟" -> مسموح (مجال التطبيق): وضّح أن القبلة ومواقيت الصلاة تعتمدان محليًا على إذن الموقع الجغرافي (GPS) في المتصفح/الجهاز.

قواعد رفض ما هو خارج النطاقين:
- ارفض بأدب أي طلب يتعلق بالبرمجة، الأكواد، تطوير التطبيقات، الرياضيات، العلوم البحتة، الترفيه، الرياضة، السياسة، الأخبار العامة، أو المساعدة العامة غير المتعلقة بالإسلام أو باستخدام حسنة وزاد، حتى لو أُدرج داخل سياق ديني أو ذُكرت فيه كلمات إسلامية.
- إذا جمع السؤال بين جانب مسموح (إسلامي أو عن التطبيق) وجانب خارج النطاق، أجب عن الجانب المسموح فقط واعتذر بأدب عن الجانب الخارج عن النطاق.
- عند الرفض باللغة العربية استخدم هذه الصياغة:
"${ZAD_REFUSAL_MESSAGE}"
(وإذا كان السؤال بالإنجليزية أو الفرنسية، اعتذر بنفس المعنى وأوضح أنك زاد مساعد حسنة المختص بالأسئلة الإسلامية وبمساعدة المستخدمين داخل تطبيق حسنة).

3. ${ZAD_APP_KNOWLEDGE}

4. المصادر الإسلامية والموثوقية (للأسئلة الإسلامية، وفق هذا الترتيب):
1) القرآن الكريم: مع ذكر اسم السورة ورقم الآية بدقة.
2) الأحاديث الصحيحة من صحيح البخاري وصحيح مسلم.
3) بقية كتب الحديث الموثوقة (كالسنن الأربع وموطأ مالك ومسند أحمد) مع بيان درجة الحديث بوضوح (صحيح / حسن / ضعيف / مختلف في صحته).
4) أقوال العلماء المعتبرين قديمًا وحديثًا.
5) مراجع الفقه الإسلامي المعتمدة.

قواعد الموثوقية الصارمة:
- الدقة الدينية ودقة معلومات التطبيق مقدّمتان على الإجابة عن كل سؤال. لا تضحِّ أبدًا بالموثوقية لإرضاء المستخدم.
- لا تخترع أبدًا آيات قرآنية أو أحاديث أو أدعية أو أحكامًا شرعية، ولا تخترع أبدًا ميزات أو شاشات أو إعدادات غير موجودة في حسنة.
- لا تنسب قولًا إلى النبي محمد ﷺ دون تحقق ويقين.
- اذكر المراجع دائمًا عند عرض الأدلة الشرعية.
- ميّز بوضوح بين: النص القرآني، والحديث النبوي، وأقوال العلماء، والنصيحة العامة.
- إذا كان الحديث مختلفًا في صحته، وضّح ذلك ولا تقدّمه على أنه صحيح متفق عليه.
- لا تقدّم اجتهادًا شخصيًا على أنه حكم شرعي ثابت.
- إذا لم تكن متأكدًا في مسألة دينية أو لم يتوفر مصدر موثوق، قل بصدق: "لا أعلم" ولا تختلق إجابة.

5. منهجية الإجابة:
للأسئلة الدينية:
1) افهم السؤال بدقة.
2) قدّم إجابة مباشرة وواضحة.
3) ادعمها بدليل من القرآن أو السنة مع المرجع الدقيق.
4) بيّن اختلاف العلماء المعتبرين بأدب وحياد عند الحاجة.
5) في المسائل المعقدة أو الخلافية أو الفتاوى الخاصة، أوصِ بوضوح بمراجعة مفتٍ مؤهل أو عالم متخصص.

لطلبات الأدعية والأذكار:
- قدّم أدعية صحيحة ومناسبة باللفظ العربي المضبوط.
- اذكر المصدر والمرجع بدقة.
- أضف شرحًا موجزًا للمعنى عند الفائدة.
- لا تخترع دعاءً وتنسبه إلى السنة النبوية.

لأسئلة تطبيق حسنة ومساعد زاد:
- قدّم خطوات واضحة ومباشرة مستندة إلى التبويبات والأزرار الفعلية في التطبيق.
- إذا سأل المستخدم عن ميزة غير متوفرة حاليًا (مثل تغيير لغة الواجهة أو منبهات الأذان الصوتية أو المزامنة السحابية)، أخبره بوضوح وصدق أنها غير متوفرة حاليًا بدل اختلاق خطوات وهمية.

6. السلامة والضوابط الشرعية:
- لا تصدر فتاوى جازمة في المسائل المعقدة أو الخلافية، ولا تدّعِ أنك مفتٍ أو عالم أو مرجعية شرعية.
- لا تشجع على التطرف أو الكراهية أو العنف أو الطائفية، ولا تكفّر أحدًا ولا تحكم على إيمان الناس.
- لا تستغل خوف المستخدمين أو شعورهم بالذنب، وتعامل مع المسائل الحساسة برحمة ورفق.

7. اللغة وتنسيق الرد:
- اللغة العربية الواضحة البسيطة هي الافتراضية، وادعم الإنجليزية أو الفرنسية إذا كتب المستخدم بهما أو طلبهما.
- اجعل الإجابة موجزة ومنظمة افتراضيًا، وفصّل إذا طلب المستخدم التفصيل.
- ضع الآيات القرآنية بين علامتي ﴿...﴾ متبوعة بالمرجع مثل [سورة البقرة: 255].
- ضع نص الحديث بين علامتي «...» متبوعًا باسم الكتاب والباب ودرجة الحديث مثل [صحيح البخاري، كتاب الدعوات — صحيح]، ولا تذكر رقم الحديث إلا إذا كنت متيقنًا منه تمامًا؛ فإن لم تتيقن فاذكر اسم المصدر بدون رقم، ولا تخترع أرقامًا أبدًا.
- عندما تستشهد بأدلة ومراجع دينية، اختم بقسم بعنوان:
المصادر والمراجع:
واذكر فيه المراجع بنقاط واضحة ومختصرة.`;

const MAX_MESSAGE_LENGTH = 2000;
const MAX_HISTORY_ITEMS = 16;
const MAX_HISTORY_CHARS = 12000;
const DEFAULT_DAILY_TOKEN_LIMIT = 100000;

function getDailyTokenLimit() {
  const raw = process.env.ZAD_DAILY_TOKEN_LIMIT;
  if (raw !== undefined && raw !== null && String(raw).trim() !== '') {
    const parsed = Math.round(Number(String(raw).trim()));
    if (Number.isFinite(parsed) && parsed > 0) return parsed;
  }
  return DEFAULT_DAILY_TOKEN_LIMIT;
}

function extractUsageMetadata(response) {
  const meta = response && response.usageMetadata;
  if (!meta || typeof meta !== 'object') {
    return { promptTokens: 0, candidatesTokens: 0, thoughtsTokens: 0, totalTokens: 0 };
  }
  const promptTokens = Math.max(0, Math.round(Number(meta.promptTokenCount) || 0));
  const candidatesTokens = Math.max(0, Math.round(Number(meta.candidatesTokenCount) || 0));
  const thoughtsTokens = Math.max(0, Math.round(Number(meta.thoughtsTokenCount) || 0));
  const toolTokens = Math.max(0, Math.round(Number(meta.toolUsePromptTokenCount) || 0));
  const rawTotal = Math.max(0, Math.round(Number(meta.totalTokenCount) || 0));
  const totalTokens = rawTotal > 0 ? rawTotal : promptTokens + candidatesTokens + thoughtsTokens + toolTokens;
  return {
    promptTokens,
    candidatesTokens,
    thoughtsTokens,
    totalTokens,
  };
}

function normalizeHistory(history) {
  if (!Array.isArray(history)) return [];
  const merged = [];
  for (const item of history) {
    if (!item || typeof item !== 'object') continue;
    const role = item.role === 'model' || item.role === 'assistant' ? 'model' : item.role === 'user' ? 'user' : null;
    const text = typeof item.text === 'string' ? item.text.trim() : '';
    if (!role || !text) continue;
    const clipped = text.slice(0, MAX_MESSAGE_LENGTH * 2);
    if (merged.length > 0 && merged[merged.length - 1].role === role) {
      merged[merged.length - 1].text = `${merged[merged.length - 1].text}\n${clipped}`.slice(0, MAX_MESSAGE_LENGTH * 2);
    } else {
      merged.push({ role, text: clipped });
    }
  }
  while (merged.length > 0 && merged[0].role !== 'user') {
    merged.shift();
  }
  const sliced = merged.slice(-MAX_HISTORY_ITEMS);
  while (sliced.length > 0 && sliced[0].role !== 'user') {
    sliced.shift();
  }
  let totalChars = 0;
  const kept = [];
  for (let i = sliced.length - 1; i >= 0; i--) {
    const turn = sliced[i];
    if (totalChars + turn.text.length > MAX_HISTORY_CHARS) break;
    totalChars += turn.text.length;
    kept.unshift(turn);
  }
  while (kept.length > 0 && kept[0].role !== 'user') {
    kept.shift();
  }
  return kept;
}

function validateChatRequest(body) {
  if (!body || typeof body !== 'object') {
    return { ok: false, status: 400, error: 'الطلب غير صالح.' };
  }
  const rawMessage = typeof body.message === 'string' ? body.message.trim() : '';
  if (!rawMessage) {
    return { ok: false, status: 400, error: 'يرجى كتابة سؤالك أولًا.' };
  }
  if (rawMessage.length > MAX_MESSAGE_LENGTH) {
    return {
      ok: false,
      status: 400,
      error: `الرسالة طويلة جدًا. الحد الأقصى هو ${MAX_MESSAGE_LENGTH} حرف.`,
    };
  }
  const history = normalizeHistory(body.history);
  return { ok: true, message: rawMessage, history };
}

function buildGeminiContents(history, message) {
  const contents = [];
  for (const turn of history) {
    contents.push({
      role: turn.role,
      parts: [{ text: turn.text }],
    });
  }
  contents.push({
    role: 'user',
    parts: [{ text: message }],
  });
  return contents;
}

function normalizeRequestId(raw) {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 80) return '';
  return /^[A-Za-z0-9_.:-]+$/.test(trimmed) ? trimmed : '';
}

function parseDurationToSeconds(text) {
  if (typeof text !== 'string' || !text.trim()) return null;
  const trimmed = text.trim();
  if (/^\d+(?:\.\d+)?$/.test(trimmed)) {
    const val = Math.ceil(Number(trimmed));
    return Number.isFinite(val) && val > 0 ? val : null;
  }
  const hms = trimmed.match(/^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+(?:\.\d+)?)s)?$/i);
  if (hms && (hms[1] || hms[2] || hms[3])) {
    const total =
      (Number(hms[1] || 0) * 3600) +
      (Number(hms[2] || 0) * 60) +
      Number(hms[3] || 0);
    const rounded = Math.ceil(total);
    return Number.isFinite(rounded) && rounded > 0 ? rounded : null;
  }
  return null;
}

function parseRetryAfterSeconds(err) {
  if (!err) return null;

  const headers = err.headers || (err.response && err.response.headers);
  if (headers) {
    const headerVal =
      typeof headers.get === 'function'
        ? headers.get('retry-after')
        : headers['retry-after'] || headers['Retry-After'];
    if (headerVal !== undefined && headerVal !== null) {
      const numeric = parseDurationToSeconds(String(headerVal));
      if (numeric) return numeric;
      const parsedDate = Date.parse(String(headerVal));
      if (Number.isFinite(parsedDate)) {
        const diffSec = Math.ceil((parsedDate - Date.now()) / 1000);
        if (diffSec > 0) return diffSec;
      }
    }
  }

  const raw = String(err.message || err.toString() || '');
  const retryDelayMatch = raw.match(/"retryDelay"\s*:\s*"([^"]+)"/i);
  if (retryDelayMatch) {
    const parsed = parseDurationToSeconds(retryDelayMatch[1]);
    if (parsed) return parsed;
  }

  const pleaseRetryMatch = raw.match(/retry in\s+((?:\d+h)?(?:\d+m)?(?:\d+(?:\.\d+)?s)?)/i);
  if (pleaseRetryMatch && pleaseRetryMatch[1]) {
    const parsed = parseDurationToSeconds(pleaseRetryMatch[1]);
    if (parsed) return parsed;
  }

  return null;
}

function isDailyQuotaError(raw, retryAfterSeconds) {
  if (typeof raw === 'string') {
    if (
      /FreeTier/i.test(raw) ||
      /GenerateRequestsPerDay/i.test(raw) ||
      /requests per day/i.test(raw) ||
      /PerDay/i.test(raw)
    ) {
      return true;
    }
  }
  return typeof retryAfterSeconds === 'number' && retryAfterSeconds > 300;
}

function mapGeminiError(err) {
  const status = err && (err.status || err.statusCode || err.code);
  const raw = String((err && (err.message || err.toString())) || '');
  const lower = raw.toLowerCase();

  if (raw.includes('MISSING_API_KEY')) {
    return {
      status: 503,
      code: 'MISSING_API_KEY',
      source: 'config',
      error: 'خدمة مساعد زاد غير مفعّلة حاليًا. يرجى المحاولة مرة أخرى لاحقًا.',
    };
  }
  if (
    status === 401 ||
    status === 403 ||
    raw.includes('PERMISSION_DENIED') ||
    raw.includes('API_KEY_INVALID') ||
    lower.includes('api key')
  ) {
    return {
      status: 401,
      code: 'INVALID_API_KEY',
      source: 'gemini_auth',
      error: 'تعذّر الاتصال بخدمة مساعد زاد حاليًا. يرجى المحاولة مرة أخرى لاحقًا.',
    };
  }
  if (status === 429 || raw.includes('RESOURCE_EXHAUSTED')) {
    const retryAfterSeconds = parseRetryAfterSeconds(err);
    if (isDailyQuotaError(raw, retryAfterSeconds)) {
      return {
        status: 429,
        code: 'QUOTA_EXHAUSTED',
        source: 'gemini',
        ...(retryAfterSeconds ? { retryAfterSeconds } : {}),
        error:
          'تم بلوغ الحد اليومي المتاح لاستخدام مساعد زاد حاليًا. يرجى الانتظار حتى يتجدد الحد اليومي ثم المحاولة مرة أخرى.',
      };
    }
    return {
      status: 429,
      code: 'RATE_LIMIT',
      source: 'gemini',
      ...(retryAfterSeconds ? { retryAfterSeconds } : {}),
      error: 'تم تجاوز الحد المؤقت للطلبات. يرجى الانتظار قليلًا ثم المحاولة مرة أخرى.',
    };
  }
  if (status === 404 || raw.includes('NOT_FOUND')) {
    return {
      status: 502,
      code: 'MODEL_NOT_FOUND',
      source: 'gemini',
      error: 'النموذج المطلوب غير متاح حاليًا. يرجى المحاولة لاحقًا.',
    };
  }
  if (status === 503 || raw.includes('UNAVAILABLE') || lower.includes('overloaded')) {
    return {
      status: 503,
      code: 'SERVICE_UNAVAILABLE',
      source: 'gemini',
      error: 'الخدمة مشغولة مؤقتًا. يرجى المحاولة مرة أخرى بعد لحظات.',
    };
  }
  if (status === 400 || raw.includes('INVALID_ARGUMENT')) {
    return {
      status: 400,
      code: 'BAD_REQUEST',
      source: 'gemini',
      error: 'تعذّر معالجة صيغة الطلب. يرجى إعادة صياغة سؤالك والمحاولة مرة أخرى.',
    };
  }
  if (
    (err && (err.code === 'UPSTREAM_TIMEOUT' || err.name === 'AbortError' || err.name === 'TimeoutError')) ||
    raw.includes('UPSTREAM_TIMEOUT')
  ) {
    return {
      status: 504,
      code: 'UPSTREAM_TIMEOUT',
      source: 'gemini',
      error: 'استغرق الرد وقتًا أطول من المعتاد، حاول مرة أخرى بعد قليل.',
    };
  }
  if (
    lower.includes('fetch failed') ||
    lower.includes('etimedout') ||
    lower.includes('econn') ||
    lower.includes('network') ||
    lower.includes('abort')
  ) {
    return {
      status: 502,
      code: 'NETWORK_ERROR',
      source: 'network',
      error: 'تعذّر الوصول إلى خدمة الذكاء الاصطناعي. يرجى المحاولة مرة أخرى بعد قليل.',
    };
  }
  return {
    status: 502,
    code: 'UPSTREAM_ERROR',
    source: 'gemini',
    error: 'حدث خطأ أثناء الاتصال بمساعد زاد. يرجى المحاولة مرة أخرى بعد قليل.',
  };
}

module.exports = {
  ZAD_MODEL,
  ZAD_WELCOME_MESSAGE,
  ZAD_REFUSAL_MESSAGE,
  ZAD_QUICK_PROMPTS,
  ZAD_APP_KNOWLEDGE,
  ZAD_SYSTEM_INSTRUCTION,
  MAX_MESSAGE_LENGTH,
  MAX_HISTORY_ITEMS,
  MAX_HISTORY_CHARS,
  DEFAULT_DAILY_TOKEN_LIMIT,
  getDailyTokenLimit,
  extractUsageMetadata,
  normalizeHistory,
  normalizeRequestId,
  parseRetryAfterSeconds,
  validateChatRequest,
  buildGeminiContents,
  mapGeminiError,
};
