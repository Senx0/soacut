import { emptyTables, type Row, type Tables } from './tables.ts'
import type { Word } from './words.ts'
import type { Asset, Lang } from './types.ts'

/** Common ways an attacker moves, and the controls that would each stop them alone. Forms offer these as a first guess. */
export const WAYS = {
  stolen: { ar: 'دخول بحساب مسروق', en: 'Signing in with a stolen account', controls: ['A.8.5'] },
  malware: { ar: 'رابط أو ملف خبيث', en: 'A malicious link or file', controls: ['A.8.7', 'A.8.23'] },
  flaw: { ar: 'ثغرة معروفة لم تُصلح', en: 'A known flaw that was never patched', controls: ['A.8.8'] },
  code: { ar: 'ثغرة في كود التطبيق', en: 'A flaw in the application’s own code', controls: ['A.8.26'] },
  inside: { ar: 'اتصال مباشر داخل الشبكة', en: 'Direct access inside the network', controls: ['A.8.22'] },
  session: {
    ar: 'جلسة مفتوحة على جهاز مخترق',
    en: 'An open session on a breached device',
    controls: ['A.8.1'],
  },
  admin: { ar: 'حساب بصلاحيات عالية', en: 'An account with high privileges', controls: ['A.8.2'] },
  rights: { ar: 'صلاحية أوسع من الحاجة', en: 'Access wider than the job needs', controls: ['A.5.18', 'A.8.3'] },
  service: {
    ar: 'حساب التطبيق على قاعدة البيانات',
    en: 'The application’s own database account',
    controls: ['A.8.3'],
  },
  share: { ar: 'رابط مشاركة مفتوح للجميع', en: 'A sharing link open to anyone', controls: ['A.5.23'] },
  release: { ar: 'تعديل في الكود يصل إلى النشر', en: 'A code change that reaches release', controls: ['A.8.4'] },
  testing: {
    ar: 'بيئة اختبار متصلة ببيانات حقيقية',
    en: 'A test environment connected to live data',
    controls: ['A.8.31'],
  },
  plug: {
    ar: 'توصيل جهاز بالشبكة من داخل المكان',
    en: 'Plugging a device into the network on site',
    controls: ['A.7.2', 'A.8.20'],
  },
  unlocked: { ar: 'جهاز متروك مفتوحاً', en: 'A device left unlocked', controls: ['A.8.1'] },
  lost: { ar: 'جهاز ضائع أو مسروق', en: 'A lost or stolen device', controls: ['A.8.24'] },
} as const satisfies Record<string, Word & { controls: string[] }>
type Way = keyof typeof WAYS

const ROLES = {
  it: { ar: 'مدير التقنية', en: 'IT Manager' },
  ciso: { ar: 'مدير أمن المعلومات', en: 'CISO' },
  hr: { ar: 'مدير الموارد البشرية', en: 'HR Manager' },
  office: { ar: 'مدير المرافق', en: 'Facilities Manager' },
  money: { ar: 'المدير المالي', en: 'Finance Manager' },
  sales: { ar: 'مدير المبيعات', en: 'Sales Manager' },
  dev: { ar: 'مدير التطوير', en: 'Engineering Lead' },
  clinic: { ar: 'المدير الطبي', en: 'Medical Director' },
  school: { ar: 'مدير شؤون الطلاب', en: 'Student Affairs Manager' },
} as const satisfies Record<string, Word>
type Role = keyof typeof ROLES

/** id, Arabic, English, type, classification, owner, and whether it is a target. */
type AssetLine = [string, string, string, Asset['type'], Asset['classification'], Role, true?]
/** Arabic, English, asset, likelihood and impact before, controls, likelihood and impact after. */
type RiskLine = [string, string, string, number, number, string[], number, number]
interface Ready {
  title: Word
  about: Word
  name: Word
  scope: Word
  entries?: [string, string, string][]
  assets: AssetLine[]
  ways: [string, string, Way][]
  risks: RiskLine[]
  /** Whether the company writes its own software. If not, the controls for that are marked as not applicable. */
  develops: boolean
}

const READY = {
  shop: {
    title: { ar: 'متجر إلكتروني', en: 'Online store' },
    about: {
      ar: 'موقع بيع، ولوحة إدارة، وبيانات عملاء ودفع',
      en: 'A sales website, an admin panel, customers, and payments',
    },
    name: { ar: 'اسم متجرك', en: 'Your store' },
    scope: {
      ar: 'موقع المتجر ولوحة إدارته وأجهزة الموظفين',
      en: 'The store website, its admin panel, and staff devices',
    },
    assets: [
      ['website', 'موقع المتجر', 'Store website', 'application', 'public', 'dev'],
      ['admin-panel', 'لوحة إدارة المتجر', 'Store admin panel', 'application', 'confidential', 'sales'],
      ['staff-laptops', 'أجهزة الموظفين', 'Staff laptops', 'endpoint', 'internal', 'it'],
      ['store-server', 'سيرفر المتجر', 'Store server', 'server', 'confidential', 'it'],
      ['customers-db', 'بيانات العملاء والطلبات', 'Customers and orders', 'database', 'restricted', 'sales', true],
      ['payments', 'حساب بوابة الدفع', 'Payment gateway account', 'service', 'restricted', 'money', true],
      ['backups', 'النسخ الاحتياطية', 'Backups', 'storage', 'restricted', 'it', true],
    ],
    ways: [
      ['internet', 'website', 'code'],
      ['internet', 'admin-panel', 'stolen'],
      ['internet', 'staff-laptops', 'malware'],
      ['website', 'store-server', 'flaw'],
      ['staff-laptops', 'admin-panel', 'session'],
      ['store-server', 'customers-db', 'service'],
      ['admin-panel', 'customers-db', 'admin'],
      ['admin-panel', 'payments', 'stolen'],
      ['store-server', 'backups', 'inside'],
    ],
    risks: [
      ['تسريب بيانات العملاء', 'Customer data leak', 'customers-db', 4, 5, ['A.8.3', 'A.8.5', 'A.8.26'], 2, 5],
      ['تحويل المدفوعات إلى حساب آخر', 'Payments sent to another account', 'payments', 3, 5, ['A.8.5'], 1, 5],
      ['ضياع النسخ الاحتياطية', 'Loss of the backups', 'backups', 3, 4, ['A.8.13', 'A.8.22'], 1, 4],
    ],
    develops: true,
  },
  clinic: {
    title: { ar: 'عيادة', en: 'Clinic' },
    about: {
      ar: 'أجهزة استقبال وأطباء، ونظام عيادة، وملفات مرضى',
      en: 'Reception and doctors, a clinic system, and patient records',
    },
    name: { ar: 'اسم عيادتك', en: 'Your clinic' },
    scope: {
      ar: 'نظام العيادة وملفات المرضى والأجهزة المتصلة بها',
      en: 'The clinic system, patient records, and the devices connected to them',
    },
    entries: [['visitor', 'زائر داخل العيادة', 'A visitor in the clinic']],
    assets: [
      ['clinic-network', 'شبكة العيادة', 'Clinic network', 'network', 'internal', 'it'],
      ['reception-pcs', 'أجهزة الاستقبال', 'Reception computers', 'endpoint', 'internal', 'it'],
      ['doctor-pcs', 'أجهزة الأطباء', 'Doctors’ computers', 'endpoint', 'internal', 'clinic'],
      ['lab-devices', 'أجهزة الأشعة والمختبر', 'Imaging and lab devices', 'endpoint', 'confidential', 'clinic'],
      ['clinic-system', 'نظام إدارة العيادة', 'Clinic management system', 'application', 'confidential', 'it'],
      ['patient-records', 'ملفات المرضى', 'Patient records', 'database', 'restricted', 'clinic', true],
      ['backups', 'النسخ الاحتياطية', 'Backups', 'storage', 'restricted', 'it', true],
    ],
    ways: [
      ['internet', 'reception-pcs', 'malware'],
      ['internet', 'doctor-pcs', 'malware'],
      ['internet', 'clinic-system', 'stolen'],
      ['visitor', 'clinic-network', 'plug'],
      ['visitor', 'reception-pcs', 'unlocked'],
      ['clinic-network', 'lab-devices', 'flaw'],
      ['clinic-network', 'clinic-system', 'inside'],
      ['reception-pcs', 'clinic-system', 'session'],
      ['doctor-pcs', 'clinic-system', 'session'],
      ['clinic-system', 'patient-records', 'service'],
      ['lab-devices', 'patient-records', 'inside'],
      ['clinic-system', 'backups', 'admin'],
    ],
    risks: [
      ['تسريب ملفات المرضى', 'Patient records leak', 'patient-records', 4, 5, ['A.8.3', 'A.8.5', 'A.8.22'], 2, 5],
      [
        'توقف العيادة بسبب برنامج فدية',
        'Ransomware stops the clinic',
        'clinic-system',
        3,
        5,
        ['A.8.7', 'A.8.13'],
        2,
        4,
      ],
      ['ضياع نسخ ملفات المرضى', 'Loss of the patient record backups', 'backups', 2, 5, ['A.8.2', 'A.8.13'], 1, 5],
    ],
    develops: false,
  },
  office: {
    title: { ar: 'مكتب أو شركة خدمات', en: 'Office or services company' },
    about: { ar: 'بريد، وملفات مشتركة، ومحاسبة، وعمل عن بعد', en: 'Email, shared files, accounting, and remote work' },
    name: { ar: 'اسم شركتك', en: 'Your company' },
    scope: {
      ar: 'أجهزة الموظفين والبريد والملفات المشتركة ونظام المحاسبة',
      en: 'Staff devices, email, shared files, and the accounting system',
    },
    assets: [
      ['email', 'البريد الإلكتروني', 'Email', 'service', 'confidential', 'it'],
      ['vpn', 'شبكة العمل عن بعد', 'Remote work network', 'network', 'internal', 'it'],
      ['staff-laptops', 'أجهزة الموظفين', 'Staff laptops', 'endpoint', 'internal', 'it'],
      [
        'shared-files',
        'الملفات المشتركة وعقود العملاء',
        'Shared files and client contracts',
        'storage',
        'confidential',
        'sales',
        true,
      ],
      ['accounting', 'نظام المحاسبة والرواتب', 'Accounting and payroll', 'application', 'restricted', 'money', true],
      ['bank', 'حساب البنك الإلكتروني', 'Online banking', 'service', 'restricted', 'money', true],
    ],
    ways: [
      ['internet', 'email', 'stolen'],
      ['internet', 'vpn', 'stolen'],
      ['internet', 'staff-laptops', 'malware'],
      ['internet', 'staff-laptops', 'lost'],
      ['email', 'shared-files', 'share'],
      ['vpn', 'shared-files', 'inside'],
      ['vpn', 'accounting', 'inside'],
      ['staff-laptops', 'shared-files', 'rights'],
      ['staff-laptops', 'accounting', 'stolen'],
      ['staff-laptops', 'bank', 'session'],
    ],
    risks: [
      ['تسريب عقود العملاء', 'Client contracts leak', 'shared-files', 4, 4, ['A.5.18', 'A.5.23', 'A.8.22'], 2, 4],
      ['تلاعب في الرواتب', 'Payroll tampering', 'accounting', 3, 5, ['A.8.5', 'A.8.22'], 1, 5],
      ['تحويل بنكي احتيالي', 'A fraudulent bank transfer', 'bank', 3, 5, ['A.5.3', 'A.8.1'], 1, 5],
    ],
    develops: false,
  },
  software: {
    title: { ar: 'شركة برمجيات', en: 'Software company' },
    about: {
      ar: 'مستودع كود، ونشر، وخدمة سحابية، وبيانات عملاء',
      en: 'A code repository, releases, a cloud account, and customer data',
    },
    name: { ar: 'اسم شركتك', en: 'Your company' },
    scope: {
      ar: 'تطوير التطبيق وتشغيله وبيانات عملائه',
      en: 'Building and running the application, and its customers’ data',
    },
    assets: [
      ['dev-laptops', 'أجهزة المطورين', 'Developer laptops', 'endpoint', 'internal', 'dev'],
      ['code-repo', 'مستودع الكود', 'Code repository', 'service', 'confidential', 'dev', true],
      ['build-service', 'خدمة البناء والنشر', 'Build and release service', 'service', 'confidential', 'dev'],
      ['cloud-account', 'حساب الخدمة السحابية', 'Cloud account', 'service', 'restricted', 'it'],
      ['test-servers', 'بيئة الاختبار', 'Test environment', 'server', 'internal', 'dev'],
      ['app-servers', 'سيرفرات التطبيق', 'Application servers', 'server', 'confidential', 'it'],
      ['customer-data', 'بيانات العملاء', 'Customer data', 'database', 'restricted', 'dev', true],
    ],
    ways: [
      ['internet', 'dev-laptops', 'malware'],
      ['internet', 'code-repo', 'stolen'],
      ['internet', 'test-servers', 'flaw'],
      ['internet', 'app-servers', 'code'],
      ['dev-laptops', 'code-repo', 'session'],
      ['code-repo', 'build-service', 'release'],
      ['build-service', 'cloud-account', 'admin'],
      ['cloud-account', 'customer-data', 'admin'],
      ['test-servers', 'customer-data', 'testing'],
      ['app-servers', 'customer-data', 'service'],
    ],
    risks: [
      ['تسريب بيانات العملاء', 'Customer data leak', 'customer-data', 4, 5, ['A.8.2', 'A.8.3', 'A.8.31'], 2, 5],
      ['سرقة الكود أو تعديله', 'Code stolen or changed', 'code-repo', 3, 4, ['A.8.4', 'A.8.5'], 1, 4],
      ['سيطرة على الحساب السحابي', 'Takeover of the cloud account', 'cloud-account', 3, 5, ['A.8.2'], 1, 5],
    ],
    develops: true,
  },
  school: {
    title: { ar: 'مدرسة أو مركز تدريب', en: 'School or training centre' },
    about: {
      ar: 'منصة تعليم، ومعمل حاسب، وسجلات طلاب ورسوم',
      en: 'A learning platform, a computer lab, student records, and fees',
    },
    name: { ar: 'اسم مدرستك', en: 'Your school' },
    scope: {
      ar: 'منصة التعليم وسجلات الطلاب والأجهزة داخل المدرسة',
      en: 'The learning platform, student records, and the devices on site',
    },
    entries: [['visitor', 'طالب أو زائر داخل المدرسة', 'A student or visitor on site']],
    assets: [
      ['school-network', 'شبكة المدرسة', 'School network', 'network', 'internal', 'it'],
      ['lab-pcs', 'أجهزة معمل الحاسب', 'Computer lab', 'endpoint', 'internal', 'it'],
      ['teacher-laptops', 'أجهزة المعلمين', 'Teachers’ laptops', 'endpoint', 'internal', 'it'],
      ['learning-platform', 'منصة التعليم', 'Learning platform', 'application', 'confidential', 'school'],
      ['student-records', 'سجلات الطلاب', 'Student records', 'database', 'restricted', 'school', true],
      ['fees', 'نظام الرسوم والرواتب', 'Fees and payroll', 'application', 'restricted', 'money', true],
    ],
    ways: [
      ['internet', 'learning-platform', 'stolen'],
      ['internet', 'teacher-laptops', 'malware'],
      ['visitor', 'lab-pcs', 'unlocked'],
      ['visitor', 'school-network', 'plug'],
      ['lab-pcs', 'student-records', 'inside'],
      ['school-network', 'fees', 'inside'],
      ['learning-platform', 'student-records', 'service'],
      ['teacher-laptops', 'student-records', 'rights'],
      ['teacher-laptops', 'fees', 'stolen'],
    ],
    risks: [
      ['تسريب بيانات الطلاب', 'Student data leak', 'student-records', 4, 5, ['A.8.3', 'A.8.5', 'A.8.22'], 2, 5],
      [
        'تغيير الدرجات بلا إذن',
        'Grades changed without permission',
        'student-records',
        3,
        4,
        ['A.5.18', 'A.8.5'],
        1,
        4,
      ],
      ['تلاعب في الرسوم أو الرواتب', 'Tampering with fees or payroll', 'fees', 3, 4, ['A.8.5', 'A.8.22'], 1, 4],
    ],
    develops: false,
  },
} satisfies Record<string, Ready>
export type ReadyKey = keyof typeof READY
export const READY_KEYS = Object.keys(READY) as ReadyKey[]
export const readyWords = (key: ReadyKey): { title: Word; about: Word } => READY[key]

/** Controls about writing software, for companies that write none. */
const DEVELOPMENT = ['A.8.4', 'A.8.25', 'A.8.27', 'A.8.28', 'A.8.30', 'A.8.31', 'A.8.33']
const OWNER_OF: Record<string, Role> = { 5: 'ciso', 6: 'hr', 7: 'office', 8: 'it' }

/**
 * A company of this kind, ready to change: its usual assets, the ways between them, the controls on each, and its risks.
 * Every control starts as planned, because only the company knows what it really has. Exceptions and evidence stay
 * empty for the same reason: they are facts with a date and an approver, not examples.
 */
export function readyTables(key: ReadyKey, lang: Lang): Tables {
  const ready: Ready = READY[key],
    p = (ar: string, en: string) => (lang === 'ar' ? ar : en),
    empty = emptyTables(lang),
    pad = (n: number) => String(n).padStart(2, '0'),
    names = new Map(ready.assets.map(([id, ar, en]) => [id, p(ar, en)]))
  const and = p('، ', ', '),
    stops = new Map<string, Map<Way, string[]>>()
  for (const [, to, way] of ready.ways)
    for (const control of WAYS[way].controls) {
      const ways = stops.get(control) ?? new Map<Way, string[]>()
      ways.set(way, [...new Set([...(ways.get(way) ?? []), names.get(to)!])])
      stops.set(control, ways)
    }
  const why = (id: string): Row => {
    if (!ready.develops && DEVELOPMENT.includes(id))
      return { status: 'not_applicable', why: p('لا نكتب برامج بأنفسنا', 'We do not write software ourselves') }
    const ways = [...(stops.get(id) ?? [])]
      .map(([way, to]) => p(`«${WAYS[way].ar}» إلى ${to.join(and)}`, `“${WAYS[way].en}” to ${to.join(and)}`))
      .join(p('، و', ', and '))
    return {
      why: ways
        ? p(`يوقف: ${ways}`, `Stops: ${ways}`)
        : p('تأكدوا من حالته عندكم، ثم اكتبوا السبب هنا', 'Check where it stands with you, then write the reason here'),
    }
  }
  return {
    ...empty,
    org: [{ name: ready.name[lang], scope: ready.scope[lang], as_of: '' }],
    entries: [...empty.entries, ...(ready.entries ?? []).map(([id, ar, en]) => ({ id, name: p(ar, en) }))],
    assets: ready.assets.map(([id, ar, en, type, classification, owner, target]) => ({
      id,
      name: p(ar, en),
      type,
      crown_jewel: target ? 'yes' : '',
      classification,
      owner: ROLES[owner][lang],
    })),
    connections: ready.ways.map(([from, to, way], i) => ({
      id: `C-${pad(i + 1)}`,
      from,
      to,
      how: WAYS[way][lang],
      guarded_by: WAYS[way].controls.join(', '),
    })),
    controls: empty.controls.map((r) => ({ ...r, owner: ROLES[OWNER_OF[r['id']![2]!]!][lang], ...why(r['id']!) })),
    risks: ready.risks.map(([ar, en, asset, likelihood, impact, controls, after, left], i) => ({
      id: `R-${pad(i + 1)}`,
      title: p(ar, en),
      asset,
      'inherent.likelihood': String(likelihood),
      'inherent.impact': String(impact),
      treatment: 'modify',
      controls: controls.join(', '),
      'residual.likelihood': String(after),
      'residual.impact': String(left),
      owner: ROLES[ready.assets.find((x) => x[0] === asset)![5]][lang],
    })),
  }
}
