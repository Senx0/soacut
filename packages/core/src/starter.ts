import { CATALOG } from './catalog.ts'
import type { Lang } from './types.ts'

/** Starter files to fill in: a tiny network and an SoA that lists every Annex A control as planned. Used by `soacut init` and by the site's template download. */
export function starterFiles(lang: Lang): Record<string, string> {
  const p = (ar: string, en: string) => (lang === 'ar' ? ar : en)
  return {
    'org.yaml': `name: ${p('اسم الشركة', 'Company name')}
scope: ${p('اكتب هنا حدود الـISMS، أي الأنظمة والمواقع والفرق', 'Which systems, sites, and teams the ISMS covers')}
entry_points:
  - { id: internet, name: ${p('الإنترنت', 'Internet')} }
`,
    'assets.yaml': `# ${p('كل أصل في سطر. ضع crown_jewel: true لأهم الأصول', 'One line per asset. Mark what matters most with crown_jewel: true')}
# type: network, server, database, application, endpoint, storage, service
# classification: public, internal, confidential, restricted
- { id: staff-vpn, name: ${p('VPN الموظفين', 'Staff VPN')}, type: network, owner: IT Manager, classification: internal }
- { id: customer-data, name: ${p('بيانات العملاء', 'Customer data')}, type: database, owner: IT Manager, classification: restricted, crown_jewel: true }
`,
    'connections.yaml': `# ${p('كل وصلة = طريقة عبور واحدة من أصل إلى أصل', 'One connection = one way to move from one asset to another')}
# ${p('guarded_by: الضوابط التي يكفي أي واحد منها وحده لإيقاف هذه الطريقة. إذا لم يوقفها شيء فاكتب []', 'guarded_by: controls that would each stop this way on their own. Use [] if nothing stops it')}
- { id: C-01, from: internet, to: staff-vpn, how: ${p('دخول بحساب مسروق', 'Signing in with a stolen account')}, guarded_by: [A.8.5] }
- { id: C-02, from: staff-vpn, to: customer-data, how: ${p('اتصال مباشر من الشبكة', 'Direct network access')}, guarded_by: [A.8.22] }
`,
    'controls.yaml': `# ${p('الـSoA. status: implemented أو planned أو not_applicable. إذا كان مطبّقاً على بعض الأصول فاكتبها في scope', 'The SoA. status: implemented, planned, or not_applicable. If it covers only some assets, list them in scope')}
${CATALOG.map((c) => `- { id: ${c.id}, status: planned, scope: all, owner: TODO, why: TODO } # ${c[lang]}`).join('\n')}
`,
    'exceptions.yaml': `# ${p('مثال، احذف علامة # لاستخدامه', 'Example, remove the # signs to use it')}
# - id: EX-01
#   control: A.8.5
#   assets: [staff-vpn]
#   reason: ${p('سبب الاستثناء', 'Why it is needed')}
#   approved_by: CISO
#   approved_on: 2027-01-01
#   expires_on: 2027-03-31
#   closed_on: 2027-03-20      # ${p('اكتبه فقط بعد أن يعود الضابط للعمل', 'Only once the control is back in place')}
#   compensating: [A.8.16]     # ${p('ضوابط بديلة، اختياري', 'Substitute controls, optional')}
[]
`,
    'evidence.yaml': `# ${p('مثال، احذف علامة # لاستخدامه', 'Example, remove the # signs to use it')}
# - id: EV-01
#   control: A.8.5
#   assets: [staff-vpn]        # ${p('أو all', 'or all')}
#   type: ${p('تصدير إعدادات', 'Settings export')}
#   collected_on: 2027-01-01
#   valid_until: 2027-06-30
#   result: pass               # ${p('أو fail', 'or fail')}
#   location: evidence/2027-01/mfa.json
#   measured_response_minutes: 40   # ${p('فقط لتمارين الاستجابة', 'Only for response drills')}
[]
`,
    'risks.yaml': `- { id: R-01, title: ${p('تسريب بيانات العملاء', 'Customer data leak')}, asset: customer-data, owner: IT Manager, inherent: { likelihood: 4, impact: 5 }, treatment: modify, controls: [A.8.5, A.8.22], residual: { likelihood: 2, impact: 5 } }
`,
  }
}
