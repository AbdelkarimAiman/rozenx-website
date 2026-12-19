-- Idempotent Tier 2 content sync + 4 approved Studio Showcase portfolio items.
-- Preserves all existing RBAC policies, triggers, and locked section IDs.

-- 1. Hero theme-aware titles (Light + Dark) and concrete trust anchor line
update public.site_settings
set value = value || jsonb_build_object(
  'title_en', 'We bring your digital dreams to reality.',
  'title_ar', 'نُحوّل أحلامك الرقمية إلى واقع.',
  'trust_line_en', '24h response · Fixed milestones · Full code ownership',
  'trust_line_ar', 'رد خلال 24 ساعة · مراحل تسليم واضحة · ملكية كاملة للكود'
)
where key = 'hero';

-- Keep site_defaults Arabic tagline aligned with Light hero title
update public.site_settings
set value = value || jsonb_build_object(
  'tagline_en', 'We bring your digital dreams to reality.',
  'tagline_ar', 'نُحوّل أحلامك الرقمية إلى واقع.'
)
where key = 'site_defaults';

-- 2. Sync polished AR/EN process steps
update public.process_steps set
  title_en = 'Discover',
  title_ar = 'الاستكشاف',
  description_en = 'Understand your vision, goals, and the people you serve.',
  description_ar = 'نفهم رؤيتك وأهدافك واحتياجات جمهورك بدقة.'
where step_number = 1;

update public.process_steps set
  title_en = 'Design',
  title_ar = 'التصميم',
  description_en = 'Shape a clear experience and a considered visual direction.',
  description_ar = 'نصمّم تجربة مستخدم واضحة وتوجّهاً بصرياً يليق بعلامتك.'
where step_number = 2;

update public.process_steps set
  title_en = 'Engineer',
  title_ar = 'الهندسة',
  description_en = 'Build a secure, reliable product with care in every detail.',
  description_ar = 'نبني منتجاً آمناً وموثوقاً بعناية في كل تفصيل تقني.'
where step_number = 3;

update public.process_steps set
  title_en = 'Launch',
  title_ar = 'الإطلاق',
  description_en = 'Test, refine, and bring your product into the real world.',
  description_ar = 'نختبر الأداء ونُتقن التفاصيل قبل إطلاق منتجك بثقة.'
where step_number = 4;

update public.process_steps set
  title_en = 'Support',
  title_ar = 'الدعم',
  description_en = 'Maintain reliability and keep evolving your product as your business grows.',
  description_ar = 'نواكب استقرار منتجك ونطوّره باستمرار مع نمو أعمالك.'
where step_number = 5;

-- 3. Sync polished AR/EN solution pitches
update public.solutions set
  pitch_en = 'Centralize tasks, approvals, and reporting in one secure panel.',
  pitch_ar = 'اجمع المهام والموافقات والتقارير في لوحة تحكم واحدة آمنة.'
where slug = 'sme-ops-dashboard';

update public.solutions set
  pitch_en = 'Launch a production-grade MVP in weeks, not months.',
  pitch_ar = 'أطلق منتجاً أولياً جاهزاً للإنتاج في أسابيع، لا أشهر.'
where slug = 'startup-mvp-blueprint';

update public.solutions set
  pitch_en = 'Capture, qualify, and follow up on every inquiry.',
  pitch_ar = 'استقبل كل استفسار، وقيّم جاهزيته، وتابعه حتى إتمام الصفقة.'
where slug = 'lead-crm-hub';

update public.solutions set
  pitch_en = 'Manage bilingual content without code.',
  pitch_ar = 'تحكّم في محتواك العربي والإنجليزي بسهولة ودون حاجة للبرمجة.'
where slug = 'bilingual-marketing-cms';

update public.solutions set
  pitch_en = 'Automate repetitive business processes end-to-end.',
  pitch_ar = 'حوّل المهام المتكررة إلى مسارات عمل مؤتمتة ومترابطة بالكامل.'
where slug = 'automation-workflow-pack';

update public.solutions set
  pitch_en = 'A polished digital presence for creators and professionals.',
  pitch_ar = 'حضور رقمي احترافي يُبرز أعمالك وخبرتك بأفضل صورة.'
where slug = 'personal-brand-studio';

-- 4. Sync polished AR/EN FAQ answers
update public.faqs set
  answer_en = 'We offer project-based engagements and ongoing support. We begin by understanding your goals and agreeing on a clear scope.',
  answer_ar = 'نتيح العمل عبر مشاريع محددة النطاق أو عقود دعم مستمرة. نبدأ دائماً بفهم أهدافك والاتفاق على خطة عمل واضحة.'
where sort_order = 1;

update public.faqs set
  answer_en = 'Timelines depend on scope, complexity, and readiness. We outline milestones and delivery expectations during discovery.',
  answer_ar = 'تعتمد المدة على نطاق المشروع وتعقيده وجاهزية المتطلبات. نحدّد المراحل ومواعيد التسليم بوضوح خلال مرحلة الاستكشاف.'
where sort_order = 2;

update public.faqs set
  answer_en = 'Yes. Arabic and English are built in from day one, including native RTL layouts and natural copy tailored to each audience.',
  answer_ar = 'نعم. نبني التجربة بالعربية والإنجليزية منذ اليوم الأول، بما يشمل التخطيط من اليمين إلى اليسار (RTL) وصياغة أصيلة لكل لغة.'
where sort_order = 3;

update public.faqs set
  answer_en = 'We design with least-privilege access, role-based permissions, row-level security where appropriate, and careful handling of sensitive data.',
  answer_ar = 'نطبّق مبدأ أقل الصلاحيات اللازمة، وصلاحيات قائمة على الأدوار (RBAC)، وحماية البيانات على مستوى الصفوف (RLS) مع عناية دقيقة بالمعلومات الحساسة.'
where sort_order = 4;

update public.faqs set
  answer_en = 'We can provide maintenance, improvements, and ongoing operational support through an agreed engagement.',
  answer_ar = 'نقدّم الصيانة والتحديثات والدعم التشغيلي المستمر بعد الإطلاق ضمن اتفاقية واضحة تناسب احتياجك.'
where sort_order = 5;

-- 5. Sync polished SEO descriptions
update public.seo_metadata set
  description_en = 'End-to-end digital delivery from a single multidisciplinary team.',
  description_ar = 'حلول رقمية متكاملة يُنفّذها فريق واحد متعدد التخصصات.'
where page_key = 'services';

update public.seo_metadata set
  description_en = 'Proven blueprints you can request today and evolve into a live product whenever you''re ready.',
  description_ar = 'تصوّرات عملية جاهزة للطلب اليوم، نطوّرها معك إلى منتج متكامل وقتما تكون مستعداً.'
where page_key = 'solutions';

-- 6. Publish 4 approved Studio Showcase — Concept items into portfolio_items
insert into public.portfolio_items (
  slug, title_en, title_ar, client_en, client_ar,
  summary_en, summary_ar, cover_image_url, gallery, tags,
  is_published, sort_order
) values
  (
    'showcase-ops-command-center',
    'SME Operations Command Center',
    'مركز قيادة عمليات المنشآت',
    'Studio Showcase — Concept',
    'نموذج عرض — استوديو RoZenX',
    'Fragmented spreadsheets and chat approvals slow down growing teams. This concept unifies task tracking, multi-step approvals, RBAC permissions, audit logs, and CSV exports in one secure bilingual panel.',
    'تُبطئ الجداول المتفرقة والموافقات عبر المحادثات عمل الفرق النامية. يوحّد هذا النموذج تتبّع المهام، والموافقات المتعددة، والصلاحيات حسب الدور (RBAC)، وسجل التدقيق، وتصدير CSV في لوحة واحدة آمنة ثنائية اللغة.',
    '/images/portfolio/ops-command-center.svg',
    '[]'::jsonb,
    ARRAY['Dashboard', 'RBAC', 'Bilingual', 'Audit Log'],
    true,
    1
  ),
  (
    'showcase-bilingual-lead-crm',
    'Smart Lead Intake & CRM Pipeline',
    'نظام استقبال الطلبات وإدارة العملاء (CRM)',
    'Studio Showcase — Concept',
    'نموذج عرض — استوديو RoZenX',
    'Businesses lose inquiries across email, chat, and unstructured forms. Demonstrates protected intake with Turnstile, rate limiting, a stage-based pipeline (New to Won), private notes, and safe 16-column CSV export.',
    'تفقد الشركات كثيراً من الفرص بسبب تشتت الطلبات بين البريد والمحادثات. يوضّح هذا النموذج مسار استقبال محمي بـ Turnstile وحدود الطلبات، ومراحل متابعة واضحة (جديد ← صفقة رابحة)، وملاحظات داخلية، وتصدير CSV آمن من 16 عموداً.',
    '/images/portfolio/bilingual-lead-crm.svg',
    '[]'::jsonb,
    ARRAY['CRM', 'Automation', 'Security', 'Analytics'],
    true,
    2
  ),
  (
    'showcase-editorial-cms-platform',
    'Bilingual Brand Site & Visual CMS',
    'منصة علامة تجارية ثنائية اللغة ولوحة إدارة محتوى',
    'Studio Showcase — Concept',
    'نموذج عرض — استوديو RoZenX',
    'Marketing teams often wait on developers for copy or SEO updates. Features native AR/EN RTL architecture, instant theme switching, section visibility toggles, SEO metadata editing, and zero-code publishing.',
    'تضطر فرق التسويق غالباً لانتظار المطورين لتعديل النصوص أو بيانات البحث. يقدّم هذا النموذج بنية عربية/إنجليزية أصلية بدعم RTL، وتبديل المظهر الفوري، وإظهار/إخفاء الأقسام، وتحرير بيانات SEO دون برمجة.',
    '/images/portfolio/editorial-cms-platform.svg',
    '[]'::jsonb,
    ARRAY['Web', 'CMS', 'SEO', 'RTL'],
    true,
    3
  ),
  (
    'showcase-workflow-automation-pack',
    'Automated Onboarding & Approval Engine',
    'محرك أتمتة التسجيل والموافقات',
    'Studio Showcase — Concept',
    'نموذج عرض — استوديو RoZenX',
    'Repetitive manual handoffs create delays and errors. Outlines webhook-driven triggers, notification routing, SLA reminders, and append-only execution logs connecting forms, CRMs, and team messaging.',
    'تتسبب المهام اليدوية المتكررة في تأخير العمليات وحدوث أخطاء. يستعرض هذا النموذج محفّزات عبر Webhooks، وتوجيه الإشعارات، وتنبيهات الالتزام بالوقت، وسجل تنفيذ موثّق يربط النماذج بأنظمة CRM وفرق العمل.',
    '/images/portfolio/workflow-automation-pack.svg',
    '[]'::jsonb,
    ARRAY['Automation', 'Webhooks', 'Operations'],
    true,
    4
  )
on conflict (slug) do update set
  title_en = excluded.title_en,
  title_ar = excluded.title_ar,
  client_en = excluded.client_en,
  client_ar = excluded.client_ar,
  summary_en = excluded.summary_en,
  summary_ar = excluded.summary_ar,
  cover_image_url = excluded.cover_image_url,
  tags = excluded.tags,
  is_published = excluded.is_published,
  sort_order = excluded.sort_order,
  updated_at = now();
