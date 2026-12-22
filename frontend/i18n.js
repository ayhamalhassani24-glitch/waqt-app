// Waqt i18n: Arabic / English toggle
// Stores preference in localStorage.waqtLang; default is English.
(function () {
  'use strict';

  const T = {
    // ── Nav ──
    'nav.plan': { en: 'Plan my week', ar: 'خطط أسبوعي' },
    'nav.agent': { en: 'AI agent', ar: 'المساعد الذكي' },
    'nav.tools': { en: 'Study tools', ar: 'أدوات الدراسة' },
    'nav.dash': { en: 'Dashboard', ar: 'لوحة' },
    'nav.focus': { en: 'Focus', ar: 'تركيز' },
    'nav.fc': { en: 'Flashcards', ar: 'بطاقات' },
    'nav.team': { en: 'Our team', ar: 'فريقنا' },
    'nav.feedback': { en: 'Feedback', ar: 'ملاحظات' },
    'brand.sub': { en: 'Study planner · UTAS', ar: 'مخطط الدراسة · UTAS' },

    // ── Hero ──
    'hero.eyebrow': { en: 'Built by UTAS students, for UTAS students', ar: 'صنعه طلاب UTAS لطلاب UTAS' },
    'hero.h1': { en: 'Your week, planned around <em>every deadline</em>.', ar: 'أسبوعك، مخطط حول <em>كل موعد نهائي</em>.' },
    'hero.sub': { en: 'Add your assignments, quizzes, projects and exams. Waqt ranks what is urgent, fills your study hours, and checks that every task fits before its due date. Then ask the AI agent anything, and take your plan away as a PDF, Excel sheet or PowerPoint.', ar: 'أضف واجباتك واختباراتك ومشاريعك وامتحاناتك. وقت يرتب الأولويات، يملأ ساعات دراستك، ويتأكد أن كل مهمة تنتهي قبل موعدها. ثم اسأل المساعد الذكي أي شيء، وحمّل خطتك كـ PDF أو Excel أو PowerPoint.' },
    'hero.cta1': { en: 'Start planning free', ar: 'ابدأ التخطيط مجاناً' },
    'hero.cta2': { en: 'Ask the AI agent', ar: 'اسأل المساعد الذكي' },
    'hero.stat1.b': { en: '3 steps', ar: '٣ خطوات' },
    'hero.stat1.span': { en: 'to a full week', ar: 'لأسبوع كامل' },
    'hero.stat2.b': { en: '4 formats', ar: '٤ صيغ' },
    'hero.stat2.span': { en: 'PDF · Excel · PPT · email', ar: 'PDF · Excel · PPT · إيميل' },
    'hero.stat3.b': { en: '0', ar: '٠' },
    'hero.stat3.span': { en: 'invented deadlines', ar: 'مواعيد مختلقة' },

    // ── Chooser ──
    'chooser.h2': { en: 'Choose how to use Waqt', ar: 'اختر كيف تستخدم وقت' },
    'chooser.lede': { en: 'Three ways to work. Pick one and everything you need opens right below it.', ar: 'ثلاث طرق للعمل. اختر واحدة وكل ما تحتاجه يظهر أسفلها.' },
    'chooser.open': { en: 'Open ✓', ar: 'مفتوح ✓' },

    // Option 1
    'opt1.title': { en: '1 · Plan my week', ar: '١ · خطط أسبوعي' },
    'opt1.desc': { en: 'Fill three simple boxes: your study hours, your tasks, and Waqt builds the timetable. Every deadline is checked.', ar: 'املأ ثلاثة حقول بسيطة: ساعات دراستك، مهامك، ووقت يبني الجدول. كل موعد نهائي يُفحص.' },
    'opt1.tag1': { en: 'Weekly timetable', ar: 'جدول أسبوعي' },
    'opt1.tag2': { en: 'Deadline check', ar: 'فحص المواعيد' },
    'opt1.tag3': { en: 'PDF · Excel · PPT', ar: 'PDF · Excel · PPT' },

    // Option 2
    'opt2.title': { en: '2 · Ask the AI agent', ar: '٢ · اسأل المساعد الذكي' },
    'opt2.desc': { en: 'Chat about priorities, exam prep, a missed session or a group project. Voice input and file attachments supported.', ar: 'تحدث عن الأولويات، التحضير للامتحان، جلسة فائتة أو مشروع جماعي. يدعم الإدخال الصوتي وإرفاق الملفات.' },
    'opt2.tag1': { en: 'Study advice', ar: 'نصائح دراسية' },
    'opt2.tag2': { en: 'Voice input', ar: 'إدخال صوتي' },
    'opt2.tag3': { en: 'File attach', ar: 'إرفاق ملف' },
    'opt2.tag4': { en: 'Emails your plan', ar: 'يرسل خطتك بالإيميل' },

    // Option 3
    'opt3.title': { en: '3 · AI study tools', ar: '٣ · أدوات دراسة ذكية' },
    'opt3.desc': { en: 'Upload your material and use smart tools: recovery plans, exam coaching, and instant explanations.', ar: 'ارفع مادتك واستخدم أدوات ذكية: خطط تعافي، تدريب امتحان، وشروحات فورية.' },
    'opt3.tag1': { en: 'Smart Recovery', ar: 'تعافي ذكي' },
    'opt3.tag2': { en: 'Exam Coach', ar: 'مدرب امتحان' },
    'opt3.tag3': { en: 'Upload & Understand', ar: 'ارفع وافهم' },

    // ── New features chooser ──
    'opt4.title': { en: '4 · Study Dashboard', ar: '٤ · لوحة الدراسة' },
    'opt4.desc': { en: 'Live stats, streaks, heatmap, and AI insights about your study habits.', ar: 'إحصائيات حية، سلسلة أيام، خريطة حرارية، ورؤى ذكية عن عاداتك الدراسية.' },
    'opt4.tag1': { en: 'Streaks', ar: 'سلاسل' },
    'opt4.tag2': { en: 'Heatmap', ar: 'خريطة حرارية' },
    'opt4.tag3': { en: 'AI Insights', ar: 'رؤى ذكية' },
    'opt5.title': { en: '5 · Focus Mode', ar: '٥ · وضع التركيز' },
    'opt5.desc': { en: 'Immersive full-screen timer with particles, progress ring, and motivational nudges.', ar: 'مؤقت غامر بملء الشاشة مع جسيمات وحلقة تقدم ورسائل تحفيزية.' },
    'opt5.tag1': { en: 'Pomodoro', ar: 'بومودورو' },
    'opt5.tag2': { en: 'Deep Focus', ar: 'تركيز عميق' },
    'opt5.tag3': { en: 'Particles', ar: 'جسيمات' },
    'opt6.title': { en: '6 · AI Flashcards', ar: '٦ · بطاقات ذكية' },
    'opt6.desc': { en: 'Upload any material and generate interactive flashcards with spaced repetition.', ar: 'ارفع أي مادة وأنشئ بطاقات تفاعلية مع التكرار المتباعد.' },
    'opt6.tag1': { en: 'Auto-Generate', ar: 'إنشاء تلقائي' },
    'opt6.tag2': { en: 'Flip & Swipe', ar: 'اقلب واسحب' },
    'opt6.tag3': { en: 'Spaced Repetition', ar: 'تكرار متباعد' },

    // ── Dashboard ──
    'dash.pill': { en: 'Option 4', ar: 'الخيار ٤' },
    'dash.h2': { en: 'Study Dashboard', ar: 'لوحة الدراسة' },
    'dash.lede': { en: 'Your study habits at a glance — streaks, focus time, task completion, and smart insights.', ar: 'عاداتك الدراسية بنظرة — سلاسل، وقت تركيز، إنجاز مهام، ورؤى ذكية.' },
    'dash.streakLabel': { en: 'Day streak', ar: 'سلسلة أيام' },
    'dash.streakSub': { en: 'consecutive study days', ar: 'أيام دراسة متواصلة' },
    'dash.tasksLabel': { en: 'Tasks done', ar: 'مهام منجزة' },
    'dash.tasksSub': { en: 'completed this week', ar: 'أُنجزت هذا الأسبوع' },
    'dash.hoursLabel': { en: 'Focus time', ar: 'وقت التركيز' },
    'dash.hoursSub': { en: 'total this week', ar: 'إجمالي هذا الأسبوع' },
    'dash.scoreLabel': { en: 'Focus score', ar: 'نقاط التركيز' },
    'dash.scoreSub': { en: 'AI prediction', ar: 'توقع ذكي' },
    'dash.heatH': { en: 'Study Heatmap — Last 4 Weeks', ar: 'خريطة حرارية — آخر ٤ أسابيع' },

    // ── Focus Mode ──
    'focus.pill': { en: 'Option 5', ar: 'الخيار ٥' },
    'focus.h2': { en: 'Focus Mode', ar: 'وضع التركيز' },
    'focus.lede': { en: 'Immersive timer with ambient particles. Pick a preset or set a custom duration.', ar: 'مؤقت غامر مع جسيمات. اختر إعداد مسبق أو مدة مخصصة.' },
    'focus.ready': { en: 'Ready', ar: 'جاهز' },
    'focus.start': { en: 'Start Focus', ar: 'ابدأ التركيز' },
    'focus.pause': { en: 'Pause', ar: 'إيقاف مؤقت' },
    'focus.resume': { en: 'Resume', ar: 'استئناف' },
    'focus.stop': { en: 'Stop', ar: 'إيقاف' },
    'focus.todayLabel': { en: 'Sessions today', ar: 'جلسات اليوم' },
    'focus.totalLabel': { en: 'Total focus', ar: 'إجمالي التركيز' },
    'focus.bestLabel': { en: 'Best streak', ar: 'أفضل سلسلة' },

    // ── Flashcards ──
    'fc.pill': { en: 'Option 6', ar: 'الخيار ٦' },
    'fc.h2': { en: 'AI Flashcards', ar: 'بطاقات ذكية' },
    'fc.lede': { en: 'Upload any PDF, notes, or document — Waqt generates flashcards instantly. Flip, rate, and track progress.', ar: 'ارفع أي ملف أو ملاحظات — وقت ينشئ بطاقات فوراً. اقلب وقيّم وتابع تقدمك.' },
    'fc.uploadBtn': { en: 'Upload material to generate flashcards', ar: 'ارفع مادة لإنشاء بطاقات' },
    'fc.question': { en: 'QUESTION', ar: 'السؤال' },
    'fc.answer': { en: 'ANSWER', ar: 'الإجابة' },
    'fc.dunno': { en: "Don't know", ar: 'لا أعرف' },
    'fc.know': { en: 'Got it!', ar: 'عرفتها!' },
    'fc.emptyH': { en: 'No flashcards yet', ar: 'لا بطاقات بعد' },
    'fc.emptySub': { en: 'Upload a document above and Waqt will create flashcards from it.', ar: 'ارفع مستنداً أعلاه ووقت سينشئ بطاقات منه.' },

    // ── Timetable import ──
    'tt.h': { en: 'Import your class timetable', ar: 'استيراد جدول حصصك' },
    'tt.lede': { en: 'Upload a screenshot or document of your timetable. Waqt will never schedule study during a class.', ar: 'ارفع لقطة شاشة أو مستند لجدولك. وقت لن يجدول دراسة أثناء الحصة.' },
    'tt.upload': { en: '📷 Upload screenshot or file', ar: '📷 ارفع لقطة شاشة أو ملف' },
    'tt.scanning': { en: 'Scanning...', ar: 'جاري الفحص...' },
    'tt.empty.h': { en: 'No classes yet', ar: 'لا توجد حصص بعد' },
    'tt.empty.sub': { en: 'Your timetable is clear — all study hours are available.', ar: 'جدولك فارغ — كل ساعات الدراسة متاحة.' },
    'tt.detected': { en: 'Detected', ar: 'تم اكتشاف' },
    'tt.class': { en: 'class', ar: 'حصة' },
    'tt.classes': { en: 'classes', ar: 'حصص' },
    'tt.someExist': { en: '(some already added)', ar: '(بعضها موجود مسبقاً)' },
    'tt.noFile': { en: 'No classes detected from this file. Try a different file.', ar: 'لم يتم اكتشاف حصص من هذا الملف. جرب ملفاً آخر.' },
    'tt.readErr': { en: 'Could not read file: ', ar: 'تعذر قراءة الملف: ' },
    'tt.removed': { en: 'Class removed', ar: 'تمت إزالة الحصة' },

    // ── Planner panel ──
    'plan.pill': { en: 'Option 1', ar: 'الخيار ١' },
    'plan.h2': { en: 'Plan my week', ar: 'خطط أسبوعي' },
    'plan.lede': { en: 'Three boxes, in order. Waqt splits big tasks into sessions of up to 2 hours, never books more than your daily limit, and never schedules study after a deadline.', ar: 'ثلاثة حقول بالترتيب. وقت يقسم المهام الكبيرة إلى جلسات حتى ساعتين، لا يتجاوز حدك اليومي، ولا يجدول دراسة بعد الموعد النهائي.' },
    'plan.box1.h': { en: 'Your study time', ar: 'وقت دراستك' },
    'plan.hpd': { en: 'Hours per day', ar: 'ساعات في اليوم' },
    'plan.startfrom': { en: 'Start from', ar: 'ابدأ من' },
    'plan.daysLabel': { en: 'Days you can study', ar: 'أيام الدراسة' },
    'plan.box2.h': { en: 'Your tasks', ar: 'مهامك' },
    'plan.noTasks': { en: 'No tasks yet', ar: 'لا توجد مهام بعد' },
    'plan.noTasksSub': { en: 'Add your first assignment, quiz, project or exam below.', ar: 'أضف أول واجب أو اختبار أو مشروع أو امتحان أدناه.' },
    'plan.course': { en: 'Course code', ar: 'رمز المقرر' },
    'plan.type': { en: 'Type', ar: 'النوع' },
    'plan.task': { en: 'Task', ar: 'المهمة' },
    'plan.deadline': { en: 'Deadline', ar: 'الموعد النهائي' },
    'plan.hours': { en: 'Hours needed', ar: 'الساعات المطلوبة' },
    'plan.diff': { en: 'How hard is it?', ar: 'ما مدى الصعوبة؟' },
    'plan.addTask': { en: 'Add this task', ar: 'أضف المهمة' },
    'plan.sample': { en: 'Try an example week', ar: 'جرب أسبوع مثال' },
    'plan.box3.h': { en: 'Your weekly plan', ar: 'خطتك الأسبوعية' },
    'plan.box3.hint': { en: 'Updates as you type', ar: 'يتحدث أثناء الكتابة' },
    'plan.export': { en: 'Take it with you:', ar: 'خذها معك:' },
    'plan.email': { en: 'Email my plan', ar: 'أرسل خطتي بالإيميل' },
    'plan.deadlineCheck': { en: 'Deadline check', ar: 'فحص المواعيد' },
    'plan.deadlineNote': { en: 'Waqt leaves the deadline day free, because your submission time may be early in the day. A plan is guidance, not a promise: always confirm dates with your lecturer.', ar: 'وقت يترك يوم الموعد النهائي فارغاً لأن وقت التسليم قد يكون مبكراً. الخطة إرشادية وليست ضماناً: تأكد دائماً من المواعيد مع المحاضر.' },

    // types
    'type.Assignment': { en: 'Assignment', ar: 'واجب' },
    'type.Project': { en: 'Project', ar: 'مشروع' },
    'type.Quiz': { en: 'Quiz', ar: 'اختبار قصير' },
    'type.Exam': { en: 'Exam', ar: 'امتحان' },
    'type.Presentation': { en: 'Presentation', ar: 'عرض تقديمي' },
    'type.Lab report': { en: 'Lab report', ar: 'تقرير مختبر' },

    // difficulty
    'diff.1': { en: 'Very easy', ar: 'سهل جداً' },
    'diff.2': { en: 'Easy', ar: 'سهل' },
    'diff.3': { en: 'Normal', ar: 'عادي' },
    'diff.4': { en: 'Hard', ar: 'صعب' },
    'diff.5': { en: 'Very hard', ar: 'صعب جداً' },

    // day names
    'day.Mon': { en: 'Mon', ar: 'إثن' },
    'day.Tue': { en: 'Tue', ar: 'ثلا' },
    'day.Wed': { en: 'Wed', ar: 'أرب' },
    'day.Thu': { en: 'Thu', ar: 'خمي' },
    'day.Fri': { en: 'Fri', ar: 'جمع' },
    'day.Sat': { en: 'Sat', ar: 'سبت' },
    'day.Sun': { en: 'Sun', ar: 'أحد' },

    // day short (2-letter for buttons)
    'day.Mo': { en: 'Mo', ar: 'إث' },
    'day.Tu': { en: 'Tu', ar: 'ثل' },
    'day.We': { en: 'We', ar: 'أر' },
    'day.Th': { en: 'Th', ar: 'خم' },
    'day.Fr': { en: 'Fr', ar: 'جم' },
    'day.Sa': { en: 'Sa', ar: 'سب' },
    'day.Su': { en: 'Su', ar: 'أح' },

    // planner dynamic
    'plan.studyWeek': { en: (n, d) => `That is ${n} of study a week, across ${d} day${d > 1 ? 's' : ''}.`, ar: (n, d) => `هذا ${n} من الدراسة في الأسبوع، على ${d} ${d > 1 ? 'أيام' : 'يوم'}.` },
    'plan.pickDay': { en: 'Pick at least one study day.', ar: 'اختر يوم دراسة واحد على الأقل.' },
    'plan.taskCount': { en: n => `${n} task${n > 1 ? 's' : ''}`, ar: n => `${n} ${n > 1 ? 'مهام' : 'مهمة'}` },
    'plan.taskAdded': { en: 'Task added to your plan', ar: 'تمت إضافة المهمة لخطتك' },
    'plan.taskRemoved': { en: 'Task removed', ar: 'تم حذف المهمة' },
    'plan.sampleLoaded': { en: 'Example week loaded — change anything you like', ar: 'تم تحميل أسبوع مثال — غيّر ما تريد' },
    'plan.addMissing': { en: v => 'Please add the ' + v + '.', ar: v => 'الرجاء إضافة ' + v + '.' },
    'plan.deadlinePast': { en: 'That deadline is on or before your start date, so there is no time left to plan it.', ar: 'هذا الموعد النهائي يقع في أو قبل تاريخ البدء، لا يوجد وقت للتخطيط.' },
    'plan.planSaved': { en: 'Plan saved to your account', ar: 'تم حفظ الخطة في حسابك' },

    // plan grid
    'grid.planned': { en: 'planned this week', ar: 'مخطط هذا الأسبوع' },
    'grid.free': { en: (n, t) => `still free of ${t}`, ar: (n, t) => `متبقي من ${t}` },
    'grid.total': { en: 'total work added', ar: 'إجمالي العمل المضاف' },
    'grid.allFits': { en: 'All fits', ar: 'الكل يناسب' },
    'grid.wontFit': { en: "won't fit before deadlines", ar: 'لن يتسع قبل المواعيد' },
    'grid.nothingRisk': { en: 'nothing at risk', ar: 'لا شيء في خطر' },
    'grid.beforeStart': { en: 'Before your start date', ar: 'قبل تاريخ البدء' },
    'grid.freeHours': { en: n => n + ' free', ar: n => n + ' متبقي' },
    'grid.fullDay': { en: 'Full day', ar: 'يوم كامل' },
    'grid.restDay': { en: 'Rest day', ar: 'يوم راحة' },
    'grid.dueToday': { en: '⏰ Due today', ar: '⏰ مطلوب اليوم' },
    'grid.week': { en: (i, d) => `Week ${i} · ${d}`, ar: (i, d) => `أسبوع ${i} · ${d}` },

    // deadline check table
    'vt.task': { en: 'Task', ar: 'المهمة' },
    'vt.deadline': { en: 'Deadline', ar: 'الموعد' },
    'vt.needed': { en: 'Needed', ar: 'المطلوب' },
    'vt.timeBefore': { en: 'Time before deadline', ar: 'الوقت قبل الموعد' },
    'vt.planned': { en: 'Planned', ar: 'المخطط' },
    'vt.shortBy': { en: 'Short by', ar: 'ينقص' },
    'vt.status': { en: 'Status', ar: 'الحالة' },
    'vt.atRisk': { en: 'At risk', ar: 'في خطر' },
    'vt.fits': { en: 'Fits', ar: 'يناسب' },
    'vt.addFirst': { en: 'Add a task in box 2 to see whether it fits before its deadline.', ar: 'أضف مهمة في الحقل 2 لترى إن كانت تناسب قبل موعدها.' },
    'vt.dontFit': { en: (n) => n === 1 ? "One task doesn't fit before the deadline" : `${n} tasks don't fit before the deadline`, ar: (n) => n === 1 ? 'مهمة واحدة لا تتسع قبل الموعد' : `${n} مهام لا تتسع قبل الموعد` },
    'vt.short': { en: (c, n, h) => `${c} ${n} is ${h} short.`, ar: (c, n, h) => `${c} ${n} ينقصها ${h}.` },
    'vt.tryAdding': { en: 'Try adding a study day, raising your daily hours, starting earlier, or asking your lecturer about an extension or a smaller scope.', ar: 'جرب إضافة يوم دراسة، زيادة ساعاتك اليومية، البدء مبكراً، أو سؤال المحاضر عن تمديد أو تقليل النطاق.' },

    // ── Agent panel ──
    'agent.pill': { en: 'Option 2', ar: 'الخيار ٢' },
    'agent.h2': { en: 'Ask the Waqt AI agent', ar: 'اسأل مساعد وقت الذكي' },
    'agent.lede': { en: 'Waqt knows your plan from Option 1, answers in plain English, and can turn any answer into a PDF, Excel sheet, PowerPoint or an email to you.', ar: 'وقت يعرف خطتك من الخيار ١، يجيب بوضوح، ويحول أي إجابة إلى PDF أو Excel أو PowerPoint أو إيميل لك.' },
    'agent.gate.h3': { en: 'Log in to chat with Waqt', ar: 'سجل دخولك للدردشة مع وقت' },
    'agent.gate.msg': { en: 'Create a free Waqt account with your UTAS email, or log in. Every chat is saved to your account, so you can pick up where you left off on any device.', ar: 'أنشئ حساب وقت مجاني بإيميل UTAS الخاص بك، أو سجل دخولك. كل محادثة محفوظة في حسابك لتكمل من أي جهاز.' },
    'agent.gate.btn': { en: 'Log in or sign up', ar: 'تسجيل دخول أو حساب جديد' },
    'agent.chatHead': { en: 'Your study-planning assistant', ar: 'مساعدك في تخطيط الدراسة' },
    'agent.newChat': { en: 'New chat', ar: 'محادثة جديدة' },
    'agent.placeholder': { en: 'Ask Waqt… e.g. I have an exam in 3 days, what should I do?', ar: 'اسأل وقت… مثلاً: عندي امتحان بعد ٣ أيام، ماذا أفعل؟' },
    'agent.send': { en: 'Send', ar: 'إرسال' },
    'agent.whatCanDo': { en: 'What Waqt can do', ar: 'ماذا يستطيع وقت' },
    'agent.yourChats': { en: 'Your chats', ar: 'محادثاتك' },
    'agent.goodToKnow': { en: 'Good to know', ar: 'جيد أن تعرف' },
    'agent.disclaimer': { en: 'Waqt never invents deadlines, grades or hours — it asks you. For official rules, extensions and grade weights, check with your lecturer. Waqt is a student project, not an official UTAS system.', ar: 'وقت لا يختلق مواعيد أو درجات أو ساعات — يسألك. للقواعد الرسمية والتمديدات وأوزان الدرجات، تأكد من المحاضر. وقت مشروع طلابي وليس نظام UTAS رسمي.' },

    // ── Tools panel ──
    'tools.pill': { en: 'Option 3', ar: 'الخيار ٣' },
    'tools.h2': { en: 'AI-powered study tools', ar: 'أدوات دراسة بالذكاء الاصطناعي' },
    'tools.lede': { en: 'Smart tools that use your course material to help you study, recover and ace your exams.', ar: 'أدوات ذكية تستخدم مادتك الدراسية لمساعدتك في الدراسة والتعافي والتفوق في امتحاناتك.' },

    // tool cards
    'tool.recovery.title': { en: 'Smart Recovery', ar: 'تعافي ذكي' },
    'tool.recovery.desc': { en: 'Falling behind? Get a realistic catch-up plan based on your tasks.', ar: 'متأخر؟ احصل على خطة تعافي واقعية بناءً على مهامك.' },
    'tool.coach.title': { en: 'AI Exam Coach', ar: 'مدرب الامتحان الذكي' },
    'tool.coach.desc': { en: 'Upload your material and get quizzed at 3 difficulty levels.', ar: 'ارفع مادتك واختبر نفسك على ٣ مستويات صعوبة.' },
    'tool.understand.title': { en: 'Upload & Understand', ar: 'ارفع وافهم' },
    'tool.understand.desc': { en: 'Drop a file and Waqt explains it in plain English.', ar: 'ارفع ملف ووقت يشرحه لك بوضوح.' },

    // tool modals
    'modal.recovery.title': { en: '⚡ Smart Recovery', ar: '⚡ تعافي ذكي' },
    'modal.recovery.noTasks': { en: 'Add tasks to your planner first (Option 1 above), then come back here for a recovery plan.', ar: 'أضف مهام لمخططك أولاً (الخيار ١ أعلاه)، ثم عد هنا لخطة التعافي.' },
    'modal.recovery.desc': { en: 'Waqt will analyse your planner and build a catch-up plan based on your deadlines and available hours.', ar: 'وقت سيحلل مخططك ويبني خطة تعافي بناءً على مواعيدك وساعاتك المتاحة.' },
    'modal.recovery.btn': { en: 'Build my recovery plan', ar: 'ابنِ خطة تعافيي' },

    'modal.coach.title': { en: '🎯 AI Exam Coach', ar: '🎯 مدرب الامتحان الذكي' },
    'modal.coach.upload': { en: 'Upload your course material', ar: 'ارفع مادتك الدراسية' },
    'modal.coach.drop': { en: 'Drop a file here or click to browse', ar: 'اسحب ملف هنا أو انقر للتصفح' },
    'modal.coach.paste': { en: 'Or paste material directly', ar: 'أو الصق المادة مباشرة' },
    'modal.coach.pasteHint': { en: 'Paste your notes, slides text, or chapter content here…', ar: 'الصق ملاحظاتك أو نص الشرائح أو محتوى الفصل هنا…' },
    'modal.coach.level': { en: 'Difficulty level', ar: 'مستوى الصعوبة' },
    'modal.coach.basic': { en: '🟢 Basic', ar: '🟢 أساسي' },
    'modal.coach.medium': { en: '🟡 Medium', ar: '🟡 متوسط' },
    'modal.coach.hard': { en: '🔴 Hard', ar: '🔴 صعب' },
    'modal.coach.start': { en: 'Start coaching', ar: 'ابدأ التدريب' },
    'modal.coach.answer': { en: 'Your answer…', ar: 'إجابتك…' },
    'modal.coach.send': { en: 'Send', ar: 'إرسال' },
    'modal.coach.voiceTitle': { en: 'Tap to speak your answer', ar: 'انقر لتتحدث بإجابتك' },
    'modal.coach.needMat': { en: 'Upload or paste material first', ar: 'ارفع أو الصق المادة أولاً' },

    'modal.understand.title': { en: '📚 Upload & Understand', ar: '📚 ارفع وافهم' },
    'modal.understand.upload': { en: 'Upload a file to understand', ar: 'ارفع ملف لفهمه' },
    'modal.understand.drop': { en: 'Drop a file here or click to browse', ar: 'اسحب ملف هنا أو انقر للتصفح' },
    'modal.understand.paste': { en: 'Or paste the content', ar: 'أو الصق المحتوى' },
    'modal.understand.pasteHint': { en: 'Paste lecture notes, code, or any text you want explained…', ar: 'الصق ملاحظات المحاضرة أو الكود أو أي نص تريد شرحه…' },
    'modal.understand.question': { en: 'What do you want to know? (optional)', ar: 'ماذا تريد أن تعرف؟ (اختياري)' },
    'modal.understand.questionHint': { en: 'e.g. Explain the main concepts, Summarize this chapter…', ar: 'مثلاً: اشرح المفاهيم الرئيسية، لخص هذا الفصل…' },
    'modal.understand.btn': { en: 'Explain this', ar: 'اشرح هذا' },
    'modal.understand.needMat': { en: 'Upload or paste something first', ar: 'ارفع أو الصق شيئاً أولاً' },

    'modal.waiting': { en: 'Waiting for answer…', ar: 'بانتظار الإجابة…' },

    // voice + file in agent
    'agent.attach': { en: '📎 Attach', ar: '📎 إرفاق' },
    'agent.voiceTitle': { en: 'Tap to speak', ar: 'انقر لتتحدث' },
    'agent.voiceUnsupported': { en: 'Voice not supported', ar: 'الصوت غير مدعوم' },

    // ── Founders ──
    'founders.h2': { en: 'The Waqt team', ar: 'فريق وقت' },
    'founders.lede': { en: 'Waqt was designed and built by five students at the University of Technology and Applied Sciences.', ar: 'وقت صُمم وبُني من قبل خمسة طلاب في جامعة التقنية والعلوم التطبيقية.' },
    'founders.utas': { en: 'Where we study. Waqt is a student project and not an official UTAS system.', ar: 'حيث ندرس. وقت مشروع طلابي وليس نظام UTAS رسمي.' },
    'founders.note': { en: 'For support or ideas to make Waqt better, send us feedback below — we read every message.', ar: 'للدعم أو أفكار لتحسين وقت، أرسل لنا ملاحظاتك أدناه — نقرأ كل رسالة.' },

    // ── Feedback ──
    'fb.h2': { en: 'Tell us what you think', ar: 'أخبرنا برأيك' },
    'fb.lede': { en: 'Your feedback goes straight to the Waqt team and stays private.', ar: 'ملاحظاتك تصل مباشرة لفريق وقت وتبقى خاصة.' },
    'fb.sendH3': { en: 'Send feedback', ar: 'إرسال ملاحظات' },
    'fb.howWorking': { en: 'How is Waqt working for you?', ar: 'كيف يعمل وقت معك؟' },
    'fb.tapStar': { en: 'Tap a star', ar: 'انقر نجمة' },
    'fb.yourMsg': { en: 'Your message', ar: 'رسالتك' },
    'fb.msgHint': { en: 'What worked well? What should we improve?', ar: 'ما الذي نجح؟ ما الذي يجب تحسينه؟' },
    'fb.sendBtn': { en: 'Send to the Waqt team', ar: 'أرسل لفريق وقت' },
    'fb.founderDesk': { en: 'Founder desk', ar: 'مكتب المؤسس' },

    // ── Footer ──
    'footer.desc': { en: 'An AI study planner built by UTAS students. Waqt is not an official UTAS system, and study plans are guidance rather than a guarantee of results.', ar: 'مخطط دراسة بالذكاء الاصطناعي بناه طلاب UTAS. وقت ليس نظام UTAS رسمي، وخطط الدراسة إرشادية وليست ضماناً للنتائج.' },
    'footer.legal': { en: 'Legal', ar: 'قانوني' },
    'footer.privacy': { en: 'Privacy', ar: 'الخصوصية' },
    'footer.terms': { en: 'Terms of use', ar: 'شروط الاستخدام' },
    'footer.contact': { en: 'Contact the team', ar: 'تواصل مع الفريق' },

    // ── Account ──
    'acct.deleteConfirm': { en: 'Delete your Waqt account?\n\nThis permanently removes your account, your saved plan and all your chats. It cannot be undone.', ar: 'حذف حسابك في وقت؟\n\nهذا يحذف حسابك وخطتك المحفوظة وجميع محادثاتك نهائياً. لا يمكن التراجع.' },
    'acct.deletePrompt': { en: 'Enter your password to confirm deleting your account:', ar: 'أدخل كلمة المرور لتأكيد حذف حسابك:' },
    'acct.deleted': { en: 'Your account and all your data have been deleted.', ar: 'تم حذف حسابك وجميع بياناتك.' },
    'acct.needPw': { en: 'Password needed to delete your account', ar: 'كلمة المرور مطلوبة لحذف حسابك' },
    'acct.deleteFail': { en: 'Could not delete your account. Try again.', ar: 'لم يتم حذف حسابك. حاول مرة أخرى.' },

    // ── Misc / General ──
    'misc.cantReach': { en: "Can't reach Waqt. Check your internet.", ar: 'لا يمكن الوصول لوقت. تحقق من الإنترنت.' },
    'misc.h': { en: n => n + ' h', ar: n => n + ' س' },
    'misc.addFirstExport': { en: 'Add a task first, then export.', ar: 'أضف مهمة أولاً ثم صدّر.' },
    'misc.langToggle': { en: 'عربي', ar: 'English' },

    // ── NEW label ──
    'hero.new': { en: 'NEW', ar: 'جديد' },

    // ── Deadline check ──
    'plan.deadlineCheck': { en: 'Deadline check', ar: 'فحص المواعيد' },
    'vt.task': { en: 'Task', ar: 'المهمة' },
    'vt.deadline': { en: 'Deadline', ar: 'الموعد' },
    'vt.needed': { en: 'Needed', ar: 'المطلوب' },
    'vt.timeBefore': { en: 'Time before deadline', ar: 'الوقت قبل الموعد' },
    'vt.planned': { en: 'Planned', ar: 'المخطط' },
    'vt.shortBy': { en: 'Short by', ar: 'ينقص' },
    'vt.status': { en: 'Status', ar: 'الحالة' },
    'plan.deadlineNote': { en: 'Waqt leaves the deadline day free, because your submission time may be early in the day. A plan is guidance, not a promise: always confirm dates with your lecturer.', ar: 'وقت يترك يوم التسليم فارغاً لأن وقت التسليم قد يكون مبكراً. الخطة إرشادية وليست وعداً: تأكد دائماً من المواعيد مع المحاضر.' },

    // ── Agent panel ──
    'agent.pill': { en: 'Option 2', ar: 'الخيار ٢' },
    'agent.h2': { en: 'Ask the Waqt AI agent', ar: 'اسأل مساعد وقت الذكي' },
    'agent.lede': { en: 'Waqt knows your plan from Option 1, answers in plain English, and can turn any answer into a PDF, Excel sheet, PowerPoint or an email to you.', ar: 'وقت يعرف خطتك من الخيار ١، ويجيب بوضوح، ويحوّل أي إجابة إلى PDF أو Excel أو PowerPoint أو إيميل.' },
    'agent.gate.h3': { en: 'Log in to chat with Waqt', ar: 'سجّل الدخول للمحادثة مع وقت' },
    'agent.gate.msg': { en: 'Create a free Waqt account with your UTAS email, or log in. Every chat is saved to your account, so you can pick up where you left off on any device.', ar: 'أنشئ حساب وقت مجاني بإيميل UTAS أو سجّل دخولك. كل محادثة تُحفظ في حسابك لتكمل من أي جهاز.' },
    'agent.gate.btn': { en: 'Log in or sign up', ar: 'تسجيل الدخول أو إنشاء حساب' },
    'agent.chatHead': { en: 'Your study-planning assistant', ar: 'مساعدك في تخطيط الدراسة' },
    'agent.newChat': { en: 'New chat', ar: 'محادثة جديدة' },
    'agent.placeholder': { en: 'Ask Waqt… e.g. I have an exam in 3 days, what should I do?', ar: 'اسأل وقت… مثلاً: عندي امتحان بعد ٣ أيام، ماذا أفعل؟' },
    'agent.send': { en: 'Send', ar: 'إرسال' },
    'agent.whatCanDo': { en: 'What Waqt can do', ar: 'ماذا يستطيع وقت' },
    'agent.yourChats': { en: 'Your chats', ar: 'محادثاتك' },
    'agent.goodToKnow': { en: 'Good to know', ar: 'معلومات مهمة' },
    'agent.disclaimer': { en: 'Waqt never invents deadlines, grades or hours — it asks you. For official rules, extensions and grade weights, check with your lecturer. Waqt is a student project, not an official UTAS system.', ar: 'وقت لا يختلق مواعيد أو درجات أو ساعات — يسألك أنت. للقواعد الرسمية والتمديدات وأوزان الدرجات، راجع محاضرك. وقت مشروع طلابي وليس نظام UTAS رسمي.' },

    // ── Tools panel ──
    'tools.pill': { en: 'Option 3', ar: 'الخيار ٣' },
    'tools.h2': { en: 'AI-powered study tools', ar: 'أدوات دراسة بالذكاء الاصطناعي' },
    'tools.lede': { en: 'Smart tools that use your course material to help you study, recover and ace your exams.', ar: 'أدوات ذكية تستخدم مادتك الدراسية لمساعدتك في المذاكرة والنجاح.' },

    // ── Founders ──
    'founders.h2': { en: 'The Waqt team', ar: 'فريق وقت' },
    'founders.lede': { en: 'Waqt was designed and built by five students at the University of Technology and Applied Sciences.', ar: 'وقت صممه وبناه خمسة طلاب في جامعة التقنية والعلوم التطبيقية.' },
    'founders.utas': { en: 'Where we study. Waqt is a student project and not an official UTAS system.', ar: 'حيث ندرس. وقت مشروع طلابي وليس نظام UTAS رسمي.' },
    'founders.note': { en: 'For support or ideas to make Waqt better, send us feedback below — we read every message.', ar: 'للدعم أو أفكار لتطوير وقت، أرسل لنا ملاحظاتك أدناه — نقرأ كل رسالة.' },

    // ── Feedback ──
    'fb.h2': { en: 'Tell us what you think', ar: 'أخبرنا برأيك' },
    'fb.lede': { en: 'Your feedback goes straight to the Waqt team and stays private.', ar: 'ملاحظاتك تصل مباشرة لفريق وقت وتبقى خاصة.' },
    'fb.sendH3': { en: 'Send feedback', ar: 'أرسل ملاحظاتك' },
    'fb.howWorking': { en: 'How is Waqt working for you?', ar: 'كيف يعمل وقت معك؟' },
    'fb.tapStar': { en: 'Tap a star', ar: 'اضغط نجمة' },
    'fb.yourMsg': { en: 'Your message', ar: 'رسالتك' },
    'fb.msgHint': { en: 'What worked well? What should we improve?', ar: 'ما الذي أعجبك؟ ما الذي يحتاج تحسين؟' },
    'fb.sendBtn': { en: 'Send to the Waqt team', ar: 'أرسل لفريق وقت' },
    'fb.founderDesk': { en: 'Founder desk', ar: 'مكتب المؤسسين' },

    // ── Footer ──
    'footer.desc': { en: 'An AI study planner built by UTAS students. Waqt is not an official UTAS system, and study plans are guidance rather than a guarantee of results.', ar: 'مخطط دراسة ذكي من طلاب UTAS. وقت ليس نظام UTAS رسمي، وخطط الدراسة إرشادية وليست ضمان نتائج.' },

    // ── Tool cards ──
    'tool.recovery.title': { en: 'Smart Recovery', ar: 'خطة التعافي' },
    'tool.recovery.desc': { en: 'Falling behind? Get a realistic catch-up plan based on your tasks.', ar: 'متأخر؟ احصل على خطة تعافي واقعية بناءً على مهامك.' },
    'tool.recovery.badge': { en: 'AI', ar: 'ذكاء' },
    'tool.recovery.empty': { en: 'Add tasks to your planner first (Option 1 above), then come back here for a recovery plan.', ar: 'أضف مهام في المخطط أولاً (الخيار ١ أعلاه)، ثم عد هنا لخطة التعافي.' },
    'tool.recovery.intro': { en: 'Waqt will analyse your planner and build a catch-up plan based on your deadlines and available hours.', ar: 'وقت سيحلل مخططك ويبني خطة تعافي بناءً على مواعيدك وساعاتك المتاحة.' },
    'tool.recovery.btn': { en: 'Build my recovery plan', ar: 'ابنِ خطة التعافي' },

    'tool.coach.title': { en: 'AI Exam Coach', ar: 'مدرب الامتحانات' },
    'tool.coach.desc': { en: 'Upload your material and get quizzed at 3 difficulty levels.', ar: 'ارفع مادتك واختبر نفسك على ٣ مستويات صعوبة.' },
    'tool.coach.badge': { en: '3 levels', ar: '٣ مستويات' },
    'tool.coach.uploadLabel': { en: 'Upload your course material', ar: 'ارفع مادة المقرر' },
    'tool.coach.pasteLabel': { en: 'Or paste material directly', ar: 'أو الصق المادة مباشرة' },
    'tool.coach.pasteHint': { en: 'Paste your notes, slides text, or chapter content here…', ar: 'الصق ملاحظاتك أو نص الشرائح أو محتوى الفصل هنا…' },
    'tool.coach.diffLabel': { en: 'Difficulty level', ar: 'مستوى الصعوبة' },
    'tool.coach.basic': { en: 'Basic', ar: 'سهل' },
    'tool.coach.medium': { en: 'Medium', ar: 'متوسط' },
    'tool.coach.hard': { en: 'Hard', ar: 'صعب' },
    'tool.coach.btn': { en: 'Start coaching', ar: 'ابدأ التدريب' },
    'tool.coach.noMaterial': { en: 'Upload or paste material first', ar: 'ارفع أو الصق المادة أولاً' },
    'tool.coach.answerHint': { en: 'Your answer…', ar: 'إجابتك…' },
    'tool.dropHint': { en: 'Drop a file here or click to browse', ar: 'اسحب ملف هنا أو اضغط للتصفح' },

    'tool.understand.title': { en: 'Upload & Understand', ar: 'ارفع وافهم' },
    'tool.understand.desc': { en: 'Drop a file and Waqt explains it in plain English.', ar: 'ارفع ملف ووقت يشرحه لك بوضوح.' },
    'tool.understand.badge': { en: 'Upload', ar: 'رفع' },
    'tool.understand.uploadLabel': { en: 'Upload a file to understand', ar: 'ارفع ملف لفهمه' },
    'tool.understand.pasteLabel': { en: 'Or paste the content', ar: 'أو الصق المحتوى' },
    'tool.understand.pasteHint': { en: 'Paste lecture notes, code, or any text you want explained…', ar: 'الصق ملاحظات المحاضرة أو الكود أو أي نص تريد شرحه…' },
    'tool.understand.qLabel': { en: 'What do you want to know? (optional)', ar: 'ماذا تريد أن تعرف؟ (اختياري)' },
    'tool.understand.qHint': { en: 'e.g. Explain the main concepts, Summarize this chapter…', ar: 'مثلاً: اشرح المفاهيم الرئيسية، لخّص هذا الفصل…' },
    'tool.understand.btn': { en: 'Explain this', ar: 'اشرح هذا' },
    'tool.understand.noMaterial': { en: 'Upload or paste something first', ar: 'ارفع أو الصق شيء أولاً' },

    // Quiz tool
    'tool.quiz.title': { en: 'Quiz Me', ar: 'اختبرني' },
    'tool.quiz.desc': { en: 'Upload material and get a multiple-choice quiz with instant feedback and scoring.', ar: 'ارفع مادتك واحصل على اختبار متعدد الخيارات مع تقييم فوري.' },
    'tool.quiz.badge': { en: 'Multiple Choice', ar: 'اختيار متعدد' },
    'tool.quiz.uploadLabel': { en: 'Upload your study material', ar: 'ارفع مادتك الدراسية' },
    'tool.quiz.pasteLabel': { en: 'Or paste your notes', ar: 'أو الصق ملاحظاتك' },
    'tool.quiz.pasteHint': { en: 'Paste lecture notes, slides text, etc.', ar: 'الصق ملاحظات المحاضرة أو نص الشرائح…' },
    'tool.quiz.btn': { en: 'Generate Quiz', ar: 'أنشئ اختبار' },
    'tool.quiz.noMaterial': { en: 'Upload or paste material first', ar: 'ارفع أو الصق مادة أولاً' },

    // Dashboard tool
    'tool.dashboard.title': { en: 'Study Dashboard', ar: 'لوحة الدراسة' },
    'tool.dashboard.desc': { en: 'View your streaks, focus time, heatmap, and study insights.', ar: 'عرض سلاسل دراستك، وقت التركيز، خريطة الحرارة، ورؤى ذكية.' },
    'tool.dashboard.badge': { en: 'Stats', ar: 'إحصائيات' },

    // Focus tool
    'tool.focus.title': { en: 'Focus Timer', ar: 'مؤقت التركيز' },
    'tool.focus.desc': { en: 'Start a countdown timer that stays visible while you study anywhere in the app.', ar: 'ابدأ مؤقت عد تنازلي يبقى ظاهراً أثناء دراستك في أي مكان.' },
    'tool.focus.badge': { en: 'Countdown', ar: 'عد تنازلي' },

    // Flashcards chooser (renumbered to opt4)
    'opt4.title': { en: '4 · AI Flashcards', ar: '4 · بطاقات ذكية' },
    'opt4.desc': { en: 'Upload any material and generate interactive flashcards with spaced repetition.', ar: 'ارفع أي مادة وأنشئ بطاقات تعليمية تفاعلية مع التكرار المتباعد.' },
    'opt4.tag1': { en: 'Auto-Generate', ar: 'إنشاء تلقائي' },
    'opt4.tag2': { en: 'Flip & Swipe', ar: 'اقلب وامسح' },
    'opt4.tag3': { en: 'Spaced Repetition', ar: 'تكرار متباعد' },

    // Updated tools description
    'opt3.desc': { en: '6 smart tools: recovery plans, exam coaching, quiz, dashboard, focus timer, and instant explanations.', ar: '6 أدوات ذكية: خطط تعافي، تدريب امتحانات، اختبارات، لوحة دراسة، مؤقت تركيز، وشرح فوري.' },
    'opt3.tag1': { en: 'Quiz & Coach', ar: 'اختبار وتدريب' },
    'opt3.tag2': { en: 'Focus Timer', ar: 'مؤقت تركيز' },
    'opt3.tag3': { en: 'Dashboard', ar: 'لوحة الدراسة' },
  };

  // ── State ──
  let lang = 'en';
  try { lang = localStorage.getItem('waqtLang') || 'en'; } catch {}
  if (lang !== 'ar') lang = 'en';

  // ── Public API ──
  function t(key, ...args) {
    const entry = T[key];
    if (!entry) return key;
    const val = entry[lang] ?? entry.en;
    return typeof val === 'function' ? val(...args) : val;
  }

  function getLang() { return lang; }

  function setLang(l) {
    lang = l === 'ar' ? 'ar' : 'en';
    try { localStorage.setItem('waqtLang', lang); } catch {}
    applyDir();
    applyStaticI18n();
    // fire event so app JS can re-render
    window.dispatchEvent(new CustomEvent('waqt-lang', { detail: { lang } }));
  }

  function applyDir() {
    const html = document.documentElement;
    html.lang = lang;
    html.dir = lang === 'ar' ? 'rtl' : 'ltr';
    document.body.style.fontFamily = lang === 'ar'
      ? "Tajawal, system-ui, -apple-system, sans-serif"
      : "Lexend, system-ui, -apple-system, sans-serif";
  }

  function applyStaticI18n() {
    document.querySelectorAll('[data-i18n]').forEach(el => {
      const key = el.dataset.i18n;
      const val = t(key);
      if (el.dataset.i18nAttr) {
        el.setAttribute(el.dataset.i18nAttr, val);
      } else if (el.dataset.i18nHtml) {
        el.innerHTML = val;
      } else {
        el.textContent = val;
      }
    });
    // update lang toggle button
    const btn = document.getElementById('lang-toggle');
    if (btn) btn.textContent = t('misc.langToggle');
  }

  // speech recognition lang
  function speechLang() { return lang === 'ar' ? 'ar-SA' : 'en-US'; }

  // expose globally
  window.WAQT_I18N = { t, getLang, setLang, speechLang, applyDir, applyStaticI18n };

  // apply on load
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => { applyDir(); applyStaticI18n(); });
  } else {
    applyDir();
    applyStaticI18n();
  }
})();
