import { WORDS, type Word, type WordList } from './words.ts'

/** The seven files as tables: one row per record, one cell per field. Entry points sit in org.yaml but get a table of their own. */
export const SHEET_KEYS = [
  'org',
  'entries',
  'assets',
  'connections',
  'controls',
  'exceptions',
  'evidence',
  'risks',
] as const
export type SheetKey = (typeof SHEET_KEYS)[number]

/** What a cell holds: a list of words, or one of these. node is an asset or an entry point, asset and assets are assets only. */
export type CellKind =
  | 'id'
  | 'text'
  | 'string'
  | 'date'
  | 'minutes'
  | 'node'
  | 'asset'
  | 'assets'
  | 'scope'
  | 'control'
  | 'controls'
  | WordList
export interface Column {
  key: string
  kind: CellKind
  label: Word
  help: Word
  /** The help only says how to write the value in a file. A form that offers the choice leaves it out. */
  written: boolean
  required: boolean
  /** The files may be opened without it, so forms ask for it last. */
  later: boolean
}
export interface Sheet {
  key: SheetKey
  file: string
  title: Word
  about: Word
  columns: Column[]
}

/** key, kind, Arabic label, English label, Arabic help, English help. A trailing ? means it may stay empty, and ?? that forms ask for it last. */
type Line = [string, CellKind, string, string, string, string, 'written'?]
const columns = (lines: Line[]): Column[] =>
  lines.map(([key, kind, ar, en, helpAr, helpEn, written]) => ({
    key: key.replace(/\?+$/, ''),
    kind,
    label: { ar, en },
    help: { ar: helpAr, en: helpEn },
    written: written === 'written',
    required: !key.endsWith('?'),
    later: key.endsWith('??'),
  }))
const sheet = (key: SheetKey, file: string, title: Word, about: Word, lines: Line[]): Sheet => ({
  key,
  file: `${file}.yaml`,
  title,
  about,
  columns: columns(lines),
})
const AUTO: [string, string] = ['اتركه فارغاً ويُكتب وحده', 'Leave it empty and it is filled in for you']

/** In Arabic the mark before the date keeps it from being shown backwards. */
const DATE: Word = { ar: 'هكذا: \u200e2027-01-31', en: 'Like this: 2027-01-31' }

export const SHEETS: Record<SheetKey, Sheet> = {
  org: sheet(
    'org',
    'org',
    { ar: 'الشركة', en: 'Company' },
    { ar: 'اسم الشركة وما يغطيه الـISMS.', en: 'The company and what its ISMS covers.' },
    [
      ['name', 'text', 'اسم الشركة', 'Company name', 'كما يظهر في التقرير', 'As it should appear in the report'],
      [
        'scope?',
        'text',
        'نطاق الـISMS',
        'ISMS scope',
        'الأنظمة والمواقع والفرق التي يغطيها',
        'The systems, sites, and teams it covers',
      ],
      [
        'as_of??',
        'date',
        'تاريخ السجلات',
        'Date of the records',
        'اتركه فارغاً ليُحسب كل شيء بتاريخ اليوم',
        'Leave it empty to work with today’s date',
      ],
    ],
  ),
  entries: sheet(
    'entries',
    'org',
    { ar: 'نقاط الدخول', en: 'Entry points' },
    { ar: 'من أين يبدأ المهاجم؟ غالباً من الإنترنت.', en: 'Where does an attacker start? Usually the internet.' },
    [
      [
        'name',
        'text',
        'نقطة الدخول',
        'Entry point',
        'مثل: الإنترنت، أو زائر في المكتب',
        'Such as the internet, or a visitor in the office',
      ],
      [
        'description??',
        'text',
        'وصف نقطة الدخول',
        'About the entry point',
        'سطر يشرحها، إذا احتاجت',
        'One line about it, if it needs one',
      ],
      ['id??', 'id', 'رمز نقطة الدخول', 'Entry point id', ...AUTO],
    ],
  ),
  assets: sheet(
    'assets',
    'assets',
    { ar: 'الأصول', en: 'Assets' },
    {
      ar: 'كل نظام أو قاعدة بيانات أو أجهزة لها قيمة عند الشركة.',
      en: 'Every system, database, or group of devices the company values.',
    },
    [
      ['name', 'text', 'اسم الأصل', 'Asset name', 'مثل: بيانات العملاء', 'Such as customer data'],
      ['type', 'type', 'نوع الأصل', 'Asset type', 'اختر الأقرب', 'Pick the closest one'],
      [
        'crown_jewel?',
        'yes',
        'هدف؟',
        'Target?',
        'نعم لأهم الأصول، وهي ما يبحث عنه المهاجم. لا بد من هدف واحد على الأقل',
        'Yes for what matters most, the things an attacker is after. At least one is needed',
      ],
      [
        'classification',
        'classification',
        'التصنيف',
        'Classification',
        'كم بياناته حساسة؟',
        'How sensitive is its data?',
      ],
      [
        'owner?',
        'string',
        'مالك الأصل',
        'Asset owner',
        'المسؤول عنه، بالمنصب لا بالاسم',
        'Who answers for it, by role',
      ],
      ['notes??', 'text', 'ملاحظات', 'Notes', 'أي شيء يفيد من يقرأ السجل', 'Anything that helps the reader'],
      ['id??', 'id', 'رمز الأصل', 'Asset id', ...AUTO],
    ],
  ),
  connections: sheet(
    'connections',
    'connections',
    { ar: 'الوصلات', en: 'Connections' },
    {
      ar: 'كل وصلة طريقة واحدة ينتقل بها المهاجم من مكان إلى مكان.',
      en: 'Each connection is one way an attacker moves from one place to the next.',
    },
    [
      ['id??', 'id', 'رقم الوصلة', 'Connection number', ...AUTO],
      ['from', 'node', 'من', 'From', 'نقطة دخول أو أصل', 'An entry point or an asset'],
      ['to', 'asset', 'إلى', 'To', 'الأصل الذي يصل إليه', 'The asset it leads to'],
      [
        'how',
        'text',
        'كيف يعبر؟',
        'How does it cross?',
        'مثل: دخول بحساب مسروق',
        'Such as signing in with a stolen account',
      ],
      [
        'guarded_by?',
        'controls',
        'الضوابط التي توقفه',
        'Controls that stop it',
        'أرقام الضوابط التي يكفي أي واحد منها لإيقافه، مثل A.8.5. اتركها فارغة إذا لم يوقفه شيء',
        'Numbers of the controls that would each stop it alone, such as A.8.5. Leave it empty if nothing does',
      ],
    ],
  ),
  controls: sheet(
    'controls',
    'controls',
    { ar: 'الضوابط', en: 'Controls' },
    {
      ar: 'بيان التطبيق، ويسمى الـSoA: كل ضوابط الملحق A وعددها 93، وحالة كل واحد عندكم.',
      en: 'The Statement of Applicability, or SoA: all 93 Annex A controls and where each one stands with you.',
    },
    [
      [
        'id',
        'id',
        'رقم الضابط',
        'Control number',
        'من الملحق A، أو رقم خاص بكم مثل X-01',
        'From Annex A, or one of your own such as X-01',
      ],
      [
        'title?',
        'text',
        'اسم الضابط',
        'Control name',
        'مكتوب لضوابط الملحق A، واكتبه للضوابط الخاصة بكم',
        'Given for Annex A, write it for your own controls',
      ],
      ['status', 'status', 'حالة الضابط', 'Control status', 'هل يعمل الآن فعلاً؟', 'Is it really working today?'],
      [
        'scope',
        'scope',
        'يغطي',
        'Covers',
        'الكل، أو أسماء الأصول التي يعمل عليها فعلاً',
        'All, or the names of the assets it really works on',
      ],
      [
        'response_target_minutes?',
        'minutes',
        'هدف الاستجابة بالدقائق',
        'Response target in minutes',
        'للضوابط التي تكشف ولا تمنع، مثل المراقبة: خلال كم دقيقة تردون؟',
        'For controls that detect rather than block, such as monitoring: how fast do you respond?',
      ],
      [
        'owner?',
        'string',
        'مالك الضابط',
        'Control owner',
        'المسؤول عنه، بالمنصب لا بالاسم',
        'Who answers for it, by role',
      ],
      [
        'why?',
        'text',
        'سبب الحالة',
        'Reason',
        'لماذا هو مطبّق، أو لماذا لا ينطبق عليكم؟',
        'Why it is applied, or why it does not apply',
      ],
      [
        'guard??',
        'guard',
        'يمنع أم يكشف؟',
        'Blocks or detects?',
        'للضوابط الخاصة بكم فقط، مثل X-01',
        'Only for your own controls, such as X-01',
      ],
    ],
  ),
  exceptions: sheet(
    'exceptions',
    'exceptions',
    { ar: 'الاستثناءات', en: 'Exceptions' },
    {
      ar: 'موافقة مؤقتة على ألا ينطبق ضابط على أصل. إذا لا يوجد عندكم استثناء فاتركها فارغة.',
      en: 'A temporary approval for a control not to apply to an asset. Leave this empty if you have none.',
    },
    [
      ['id??', 'id', 'رقم الاستثناء', 'Exception number', ...AUTO],
      [
        'control',
        'control',
        'الضابط المستثنى',
        'Excepted control',
        'رقمه، مثل A.8.5',
        'Its number, such as A.8.5',
        'written',
      ],
      [
        'assets',
        'assets',
        'مستثنى على',
        'Excepted on',
        'أسماء الأصول، وبينها فاصلة',
        'Asset names, with commas between them',
        'written',
      ],
      ['reason', 'text', 'سبب الاستثناء', 'Reason for it', 'لماذا احتجتم إليه؟', 'Why was it needed?'],
      [
        'approved_by',
        'string',
        'من وافق عليه',
        'Approved by',
        'المنصب، مثل: مدير أمن المعلومات',
        'The role, such as CISO',
      ],
      ['approved_on', 'date', 'تاريخ الموافقة', 'Approved on', DATE.ar, DATE.en, 'written'],
      ['expires_on', 'date', 'ينتهي في', 'Ends on', DATE.ar, DATE.en, 'written'],
      [
        'closed_on??',
        'date',
        'أُغلق في',
        'Closed on',
        'اكتبه فقط بعد أن يعود الضابط للعمل',
        'Only once the control is back in place',
      ],
      [
        'compensating??',
        'controls',
        'الضوابط البديلة',
        'Substitute controls',
        'ضوابط أخرى تعوّض الضابط المستثنى',
        'Other controls that stand in for it',
      ],
    ],
  ),
  evidence: sheet(
    'evidence',
    'evidence',
    { ar: 'الأدلة', en: 'Evidence' },
    {
      ar: 'إثبات أن الضابط يعمل فعلاً، ومعه تاريخ صلاحية. الضابط المطبّق بلا دليل يُحسب غير مثبت.',
      en: 'Proof that a control really works, with an end date. An applied control without evidence counts as unproven.',
    },
    [
      ['id??', 'id', 'رقم الدليل', 'Evidence number', ...AUTO],
      [
        'control',
        'control',
        'الضابط الذي يثبته',
        'Control it proves',
        'رقمه، مثل A.8.5',
        'Its number, such as A.8.5',
        'written',
      ],
      [
        'assets',
        'scope',
        'يثبته على',
        'Proven on',
        'الكل، أو أسماء الأصول التي فُحصت',
        'All, or the names of the assets that were tested',
      ],
      [
        'type',
        'text',
        'نوع الدليل',
        'Kind of evidence',
        'مثل: تصدير إعدادات، أو تقرير فحص',
        'Such as a settings export or a test report',
      ],
      [
        'result',
        'result',
        'نتيجة الفحص',
        'Test result',
        'هل نجح الضابط في آخر فحص؟',
        'Did the control pass its last test?',
      ],
      ['collected_on', 'date', 'تاريخ الجمع', 'Collected on', DATE.ar, DATE.en, 'written'],
      ['valid_until', 'date', 'صالح حتى', 'Valid until', DATE.ar, DATE.en, 'written'],
      [
        'location?',
        'string',
        'مكان الدليل',
        'Where it is kept',
        'اسم الملف أو المجلد',
        'The name of the file or folder',
      ],
      [
        'measured_response_minutes??',
        'minutes',
        'وقت الاستجابة الفعلي بالدقائق',
        'Measured response in minutes',
        'فقط لتمارين الاستجابة',
        'Only for response drills',
      ],
    ],
  ),
  risks: sheet(
    'risks',
    'risks',
    { ar: 'المخاطر', en: 'Risks' },
    {
      ar: 'كل خطر مربوط بأصل، مع تقديره قبل المعالجة وبعدها من 1 إلى 5.',
      en: 'Each risk belongs to an asset, scored from 1 to 5 before and after treatment.',
    },
    [
      ['id??', 'id', 'رقم الخطر', 'Risk number', ...AUTO],
      ['title', 'text', 'الخطر', 'Risk', 'مثل: تسريب بيانات العملاء', 'Such as a customer data leak'],
      ['asset', 'asset', 'الأصل المعرّض', 'Asset at risk', 'اسم الأصل', 'The name of the asset', 'written'],
      [
        'inherent.likelihood',
        'level',
        'الاحتمال قبل المعالجة',
        'Likelihood before',
        'من 1 إلى 5',
        'From 1 to 5',
        'written',
      ],
      ['inherent.impact', 'level', 'الأثر قبل المعالجة', 'Impact before', 'من 1 إلى 5', 'From 1 to 5', 'written'],
      [
        'treatment',
        'treatment',
        'طريقة المعالجة',
        'Treatment',
        'ماذا قررتم أن تفعلوا به؟',
        'What you decided to do about it',
      ],
      [
        'controls?',
        'controls',
        'ضوابط المعالجة',
        'Treating controls',
        'أرقام الضوابط التي تخففه',
        'Numbers of the controls that reduce it',
      ],
      [
        'residual.likelihood',
        'level',
        'الاحتمال بعد المعالجة',
        'Likelihood after',
        'من 1 إلى 5',
        'From 1 to 5',
        'written',
      ],
      ['residual.impact', 'level', 'الأثر بعد المعالجة', 'Impact after', 'من 1 إلى 5', 'From 1 to 5', 'written'],
      ['owner?', 'string', 'مالك الخطر', 'Risk owner', 'المسؤول عنه، بالمنصب لا بالاسم', 'Who answers for it, by role'],
    ],
  ),
}

/** The label of a text column in the other language, for records that are written in both. */
export const inEnglish = (label: Word): Word => ({ ar: `${label.ar} بالإنجليزي`, en: `${label.en} in English` })
export const isWordList = (kind: CellKind): kind is WordList => Object.hasOwn(WORDS, kind)
