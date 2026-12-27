import type { CatalogEntry, Guard } from './types.ts'

// Annex A control numbers from ISO/IEC 27001:2022 with short labels written for this project. They are not the standard's text.
// Last column is this project's own call on whether a control can stop an attacker's movement: b blocks, d detects, empty is organisational.
const RAW = `
5.1|سياسات أمن المعلومات|Security policies|
5.2|الأدوار والمسؤوليات|Roles and responsibilities|
5.3|فصل المهام|Duty separation|
5.4|مسؤوليات الإدارة|Management duties|
5.5|التواصل مع الجهات الرسمية|Contact with authorities|
5.6|التواصل مع المجموعات المتخصصة|Contact with specialist groups|
5.7|استخبارات التهديدات|Threat intelligence|
5.8|الأمن في إدارة المشاريع|Security in projects|
5.9|جرد المعلومات والأصول|Asset inventory|
5.10|الاستخدام المقبول للأصول|Acceptable use|
5.11|إرجاع الأصول|Return of assets|
5.12|تصنيف المعلومات|Information classification|
5.13|وسم المعلومات|Information labelling|
5.14|نقل المعلومات|Information transfer|
5.15|التحكم بالوصول|Access control|b
5.16|إدارة الهويات|Identity management|b
5.17|بيانات التحقق|Authentication information|b
5.18|حقوق الوصول|Access rights|b
5.19|الأمن مع الموردين|Supplier relationships|
5.20|الأمن في عقود الموردين|Supplier agreements|
5.21|سلسلة توريد التقنية|ICT supply chain|
5.22|متابعة خدمات الموردين|Supplier service monitoring|
5.23|أمن الخدمات السحابية|Cloud services|b
5.24|التجهيز لإدارة الحوادث|Incident planning|
5.25|تقييم الأحداث الأمنية|Event assessment|
5.26|الاستجابة للحوادث|Incident response|d
5.27|التعلم من الحوادث|Learning from incidents|
5.28|جمع الأدلة|Collection of evidence|
5.29|الأمن أثناء التعطل|Security during disruption|
5.30|جاهزية التقنية للاستمرارية|ICT continuity readiness|
5.31|المتطلبات النظامية والتعاقدية|Legal and contractual requirements|
5.32|حقوق الملكية الفكرية|Intellectual property|
5.33|حماية السجلات|Protection of records|
5.34|الخصوصية والبيانات الشخصية|Privacy and personal data|
5.35|المراجعة المستقلة للأمن|Independent review|
5.36|الالتزام بالسياسات والمعايير|Policy compliance|
5.37|إجراءات التشغيل الموثقة|Operating procedures|
6.1|التحقق قبل التوظيف|Screening|
6.2|شروط التوظيف|Employment terms|
6.3|التوعية والتدريب|Awareness and training|
6.4|الإجراءات التأديبية|Disciplinary process|
6.5|المسؤوليات بعد انتهاء العمل|After employment ends|
6.6|اتفاقيات السرية|Confidentiality agreements|
6.7|العمل عن بعد|Remote working|b
6.8|الإبلاغ عن الأحداث الأمنية|Event reporting|
7.1|حدود الأمن المادي|Physical perimeters|b
7.2|الدخول المادي|Physical entry|b
7.3|تأمين المكاتب والمرافق|Offices and facilities|b
7.4|المراقبة المادية|Physical monitoring|d
7.5|الحماية من التهديدات البيئية|Environmental threats|
7.6|العمل في المناطق الآمنة|Work in secure areas|
7.7|المكتب والشاشة الخالية|Clear desk and screen|
7.8|موقع المعدات وحمايتها|Equipment siting|
7.9|الأصول خارج المقر|Off-site assets|
7.10|وسائط التخزين|Storage media|b
7.11|الخدمات المساندة|Supporting utilities|
7.12|أمن الكابلات|Cabling security|
7.13|صيانة المعدات|Equipment maintenance|
7.14|الإتلاف الآمن للمعدات|Secure disposal|
8.1|أجهزة المستخدمين|User devices|b
8.2|الصلاحيات العالية|Privileged access|b
8.3|تقييد الوصول للمعلومات|Access restriction|b
8.4|الوصول للكود المصدري|Source code access|b
8.5|التحقق الآمن من الهوية|Secure authentication|b
8.6|إدارة السعة|Capacity management|
8.7|الحماية من البرمجيات الخبيثة|Malware protection|b
8.8|إدارة الثغرات التقنية|Vulnerability management|b
8.9|إدارة الإعدادات|Configuration management|b
8.10|حذف المعلومات|Information deletion|
8.11|إخفاء البيانات|Data masking|b
8.12|منع تسرب البيانات|Data leakage prevention|b
8.13|النسخ الاحتياطي|Backup|
8.14|ازدواجية الأنظمة|Redundancy|
8.15|السجلات|Logging|
8.16|المراقبة|Monitoring|d
8.17|تزامن الوقت|Clock synchronisation|
8.18|برامج الصلاحيات الخاصة|Privileged utilities|b
8.19|تثبيت البرامج على الأنظمة|Software installation|b
8.20|أمن الشبكات|Network security|b
8.21|أمن خدمات الشبكة|Network services|b
8.22|عزل الشبكات|Network segregation|b
8.23|تصفية الويب|Web filtering|b
8.24|التشفير|Cryptography|b
8.25|دورة التطوير الآمن|Secure development|
8.26|متطلبات أمن التطبيقات|Application security|b
8.27|مبادئ الهندسة الآمنة|Secure engineering|
8.28|البرمجة الآمنة|Secure coding|
8.29|اختبار الأمن قبل الإطلاق|Security testing|
8.30|التطوير الخارجي|Outsourced development|
8.31|فصل بيئات التطوير والإنتاج|Environment separation|b
8.32|إدارة التغيير|Change management|
8.33|بيانات الاختبار|Test information|
8.34|حماية الأنظمة أثناء التدقيق|Protection during audits|
`

const GUARD: Record<string, Guard> = { b: 'block', d: 'detect', '': 'none' }

export const CATALOG: CatalogEntry[] = RAW.trim()
  .split('\n')
  .map((line) => {
    const [n, ar, en, g] = line.split('|') as [string, string, string, string]
    return { id: `A.${n}`, ar, en, guard: GUARD[g]! }
  })
export const CATALOG_BY_ID = new Map(CATALOG.map((c) => [c.id, c]))
