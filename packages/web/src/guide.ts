import type { Text } from '@soacut/core'

export interface GuideStep {
  clause: string
  title: Text
  action: Text
  output: Text
  here: string[]
  done: Text
}
const x = (ar: string, en: string): Text => ({ ar, en })

/** Written for this project. Clause numbers follow ISO/IEC 27001:2022, the wording is not the standard's. */
export const GUIDE: GuideStep[] = [
  {
    clause: '4.1, 4.2',
    title: x('افهم الشركة ومن يهمه أمنها', 'Know the company and who cares about its security'),
    action: x(
      'اكتب ما يؤثر على أمن المعلومات من داخل الشركة وخارجها، ومن ينتظر منها شيئاً: عملاء وجهات رسمية وشركاء وموظفون.',
      'Write down what affects information security inside and outside the company, and who expects something from it: customers, authorities, partners, staff.',
    ),
    output: x('قائمة السياق والأطراف المعنية', 'A list of the context and interested parties'),
    here: [],
    done: x('يمكنك أن تذكر ما يطلبه كل طرف', 'You can say what each party asks for'),
  },
  {
    clause: '4.3',
    title: x('حدد النطاق', 'Set the scope'),
    action: x(
      'قرر أي الأنظمة والمواقع والفرق داخل الـISMS، واكتب سبب كل استبعاد.',
      'Decide which systems, sites, and teams are in, and write why anything is left out.',
    ),
    output: x('وثيقة النطاق (إلزامية)', 'The scope document (mandatory)'),
    here: ['org.yaml'],
    done: x('من يقرأ النطاق يعرف ما الذي خارجه', 'Anyone who reads it knows what is outside'),
  },
  {
    clause: '5.2, 5.3',
    title: x('اكتب السياسة ووزّع الأدوار', 'Write the policy and assign roles'),
    action: x(
      'سياسة أمن معلومات قصيرة تعتمدها الإدارة، وجدول يوضح من المسؤول عن ماذا.',
      'A short information security policy approved by management, and a table of who is responsible for what.',
    ),
    output: x('السياسة المعتمدة (إلزامية) وجدول الأدوار', 'The approved policy (mandatory) and the role table'),
    here: [],
    done: x('السياسة موقعة، والموظفون يعرفون أين يجدونها', 'It is signed, and staff know where to find it'),
  },
  {
    clause: '6.2',
    title: x('ضع أهدافاً تُقاس', 'Set goals you can measure'),
    action: x(
      'اختر أهدافاً قليلة، لكل منها رقم وتاريخ ومالك. مثال: لا يبقى استثناء مفتوحاً أكثر من أسبوع بعد انتهاء مدته.',
      'Pick a few goals, each with a number, a date, and an owner. Example: no exception stays open more than a week past its end date.',
    ),
    output: x('قائمة الأهداف (إلزامية)', 'The list of objectives (mandatory)'),
    here: [],
    done: x('كل هدف له طريقة قياس وموعد', 'Every goal has a measure and a deadline'),
  },
  {
    clause: 'A.5.9',
    title: x('اجرد الأصول', 'List the assets'),
    action: x(
      'اكتب كل نظام وقاعدة بيانات وجهاز مهم، ومالكه وتصنيفه. علّم أهم ثلاثة إلى سبعة أصول كأهداف.',
      'Write down every system, database, and device that matters, with its owner and classification. Mark the top three to seven as targets.',
    ),
    output: x('سجل الأصول', 'The asset register'),
    here: ['assets.yaml'],
    done: x('كل أصل له مالك', 'Every asset has an owner'),
  },
  {
    clause: 'A.8.20, A.8.22',
    title: x('ارسم من يصل إلى من', 'Map who can reach what'),
    action: x(
      'ابدأ من كل هدف وارجع للخلف: كيف يُوصل إليه؟ اكتب كل طريقة عبور كوصلة، ومعها كل ضابط يكفي وحده لإيقافها.',
      'Start at each target and work backwards: how is it reached? Record each way across as a connection, with every control that would stop it alone.',
    ),
    output: x('خريطة الاتصالات', 'The connection map'),
    here: ['connections.yaml'],
    done: x(
      'كل هدف له وصلة داخلة، ومسؤول الشبكة راجع الخريطة',
      'Every target has a way in, and whoever runs the network has reviewed the map',
    ),
  },
  {
    clause: '6.1.2, 8.2',
    title: x('قيّم المخاطر', 'Assess the risks'),
    action: x(
      'لكل هدف اكتب ما قد يحدث، ثم احتماله وأثره من 1 إلى 5 قبل أي ضابط.',
      'For each target write what could happen, then its likelihood and impact from 1 to 5 before any control.',
    ),
    output: x('منهجية التقييم ونتائجه (كلاهما إلزامي)', 'The assessment method and its results (both mandatory)'),
    here: ['risks.yaml'],
    done: x(
      'شخصان يستخدمان المنهجية نفسها يصلان إلى أرقام متقاربة',
      'Two people using the method reach similar numbers',
    ),
  },
  {
    clause: '6.1.3, 8.3',
    title: x('عالج المخاطر', 'Treat the risks'),
    action: x(
      'اختر لكل خطر: تخفيف أو قبول أو تجنب أو مشاركة. حدد الضوابط، ثم قدّر المتبقي.',
      'For each risk choose to modify, accept, avoid, or share it. Pick the controls, then estimate what remains.',
    ),
    output: x('خطة المعالجة ونتائجها (إلزامية)', 'The treatment plan and its results (mandatory)'),
    here: ['risks.yaml'],
    done: x('كل خطر متبقٍ وافق عليه مالكه', 'Every residual risk is accepted by its owner'),
  },
  {
    clause: '6.1.3 d',
    title: x('اكتب الـSoA', 'Write the SoA'),
    action: x(
      'مرّ على 93 ضابطاً في الملحق A. اكتب لكل واحد حالته وسببها، والأصول التي يغطيها فعلاً.',
      'Go through the 93 controls in Annex A. For each, write its status, why, and which assets it really covers.',
    ),
    output: x('بيان التطبيق (إلزامي)', 'The Statement of Applicability (mandatory)'),
    here: ['controls.yaml'],
    done: x(
      'لا توجد كلمة مطبّق بلا نطاق، ولا استبعاد بلا سبب',
      'No "implemented" without a scope, no exclusion without a reason',
    ),
  },
  {
    clause: '7.2, 7.3',
    title: x('جهّز الناس', 'Prepare the people'),
    action: x(
      'درّب من يشغّل الضوابط، وعرّف بقية الموظفين بدورهم، واحفظ ما يثبت ذلك.',
      'Train whoever runs the controls, tell everyone else their part, and keep proof of both.',
    ),
    output: x('أدلة الكفاءة (إلزامية)', 'Evidence of competence (mandatory)'),
    here: [],
    done: x('كل ضابط له شخص يعرف كيف يشغّله', 'Every control has someone who knows how to run it'),
  },
  {
    clause: '6.1.3 f',
    title: x('سجّل كل استثناء', 'Record every exception'),
    action: x(
      'كل خروج عن ضابط مطبّق يحتاج سبباً، ومن وافق عليه، وتاريخ انتهاء، وضابطاً بديلاً إن أمكن. جرّب أثره قبل الموافقة.',
      'Every departure from an implemented control needs a reason, an approver, an end date, and a substitute control if possible. Try its effect before approving.',
    ),
    output: x(
      'سجل الاستثناءات. المعيار لا يذكره بهذا الاسم، لكنه طريقة عملية لإثبات قبول الخطر.',
      'The exception register. The standard does not name it, but it is a practical way to prove the risk was accepted.',
    ),
    here: ['exceptions.yaml', 'soacut try'],
    done: x('لا يوجد استثناء انتهت مدته ولم يُغلق', 'No exception has run out without being closed'),
  },
  {
    clause: '7.5, 8.1, 9.1',
    title: x('اجمع الأدلة وقِس', 'Collect evidence and measure'),
    action: x(
      'لكل ضابط يحرس وصلة: دليل حديث على الأصل نفسه، بتاريخ صلاحية. ضوابط المراقبة تحتاج تمريناً يقيس وقت الاستجابة.',
      'For every control that guards a connection: recent evidence on that very asset, with an end date. Monitoring controls need a drill that measures response time.',
    ),
    output: x('سجل الأدلة ونتائج القياس (إلزامية)', 'The evidence register and measurement results (mandatory)'),
    here: ['evidence.yaml', 'soacut forecast'],
    done: x('soacut check لا يعرض أي هدف غير مثبت', 'soacut check shows no unproven target'),
  },
  {
    clause: '9.2',
    title: x('دقّق داخلياً', 'Audit internally'),
    action: x(
      'خطة تدقيق، ومدقق لا يراجع عمله، وتقرير بالنتائج. ابدأ العينات من الطرق المفتوحة.',
      'An audit plan, an auditor who does not review their own work, and a report. Start your samples from the open paths.',
    ),
    output: x('برنامج التدقيق ونتائجه (كلاهما إلزامي)', 'The audit programme and its results (both mandatory)'),
    here: ['soacut check', 'soacut explain'],
    done: x('كل طريق مفتوح له ملاحظة في التقرير', 'Every open path has a finding in the report'),
  },
  {
    clause: '9.3',
    title: x('راجع مع الإدارة', 'Review with management'),
    action: x(
      'اعرض النتائج والمخاطر وما سيتغير في الأشهر القادمة، واخرج بقرارات لها مالك وتاريخ.',
      'Present the results, the risks, and what will change in the coming months. Leave with decisions that have an owner and a date.',
    ),
    output: x('نتائج مراجعة الإدارة (إلزامية)', 'The management review results (mandatory)'),
    here: ['soacut check --format md', 'soacut forecast'],
    done: x('المحضر فيه قرارات، وليس عرضاً فقط', 'The minutes hold decisions, not just slides'),
  },
  {
    clause: '10.1, 10.2',
    title: x('صحّح وحسّن', 'Correct and improve'),
    action: x(
      'لكل خلل اكتب سببه وتصحيحه، وتأكد أنه لن يتكرر. ابدأ بأقل تعديلات تغلق كل الأهداف.',
      'For every failure write its cause and its correction, and make sure it does not come back. Start with the fewest changes that close every target.',
    ),
    output: x(
      'سجل عدم المطابقة والإجراءات التصحيحية (إلزامي)',
      'The nonconformity and corrective action record (mandatory)',
    ),
    here: ['soacut try --fix', 'soacut diff'],
    done: x(
      'الإصلاح مكتوب في الملفات مع دليله، وsoacut check يؤكده',
      'The fix is in the files with its evidence, and soacut check confirms it',
    ),
  },
]
