import { Fragment } from 'react'
import { Check, Minus } from 'lucide-react'
import { PUBLIC_TIERS } from '@/lib/pricing'

// Detailed feature matrix: grouped rows x the four plans on sale. Cell = true (check) | false (dash) | string.
// Column order matches PUBLIC_TIERS: free, pro, agency, enterprise (the one ladder, the same on 0n3.app).
// Every number here is a limit 0n3's gates enforce for that plan (0n3 billing.js LIMITS); nothing is a promise beyond them.
type Cell = boolean | string
type Row = { feat: string; cells: [Cell, Cell, Cell, Cell] }
type Group = { label: string; rows: Row[] }

const GROUPS: Group[] = [
  {
    label: 'Usage & limits',
    rows: [
      { feat: 'Actions a month included', cells: ['100', '2,500', '10,000', '25,000'] },
      { feat: 'Connected apps', cells: ['5', 'Any number', 'Any number', 'Any number'] },
      { feat: 'Automated jobs', cells: ['3', '100', '250', 'Any number'] },
      { feat: 'Workspaces', cells: ['1', '10', '15', 'Any number'] },
      { feat: 'Custom domains', cells: [false, '5', '10', '25'] },
      { feat: 'Developer apps (Sign in with 0n3)', cells: [false, '5', '10', '25'] },
    ],
  },
  {
    label: 'CRM',
    rows: [
      { feat: 'Your own CRM account, with 0n3 installed', cells: [false, true, true, true] },
      { feat: 'Every CRM feature (all but Labs)', cells: [false, true, true, true] },
      { feat: 'Connect a CRM you already have', cells: [true, true, true, true] },
    ],
  },
  {
    label: 'Build & run',
    rows: [
      { feat: 'The 0n3 app, its AI and 0nTask', cells: [true, true, true, true] },
      { feat: 'Desk Agent: your AI runs jobs on your computer', cells: [false, true, true, true] },
      { feat: 'Share apps with a link', cells: [false, true, true, true] },
      { feat: 'White-label apps and pages', cells: [false, true, true, true] },
      { feat: '0nTask Command team seats', cells: [false, false, '3', '3'] },
      { feat: 'AI-built client apps (Enterprise only)', cells: [false, false, false, true] },
    ],
  },
]

function CellValue({ value, accent }: { value: Cell; accent: boolean }) {
  if (value === true)
    return <Check className="mx-auto h-4 w-4" style={{ color: accent ? '#7ed957' : '#9ca3af' }} />
  if (value === false) return <Minus className="mx-auto h-4 w-4 text-white/20" />
  return <span className="text-xs font-medium text-white/80">{value}</span>
}

export default function PricingComparison() {
  const cols = PUBLIC_TIERS // free, pro, agency, enterprise
  return (
    <section className="relative overflow-hidden border-y border-white/5 bg-[#020810]">
      <div
        aria-hidden
        className="pointer-events-none absolute -top-32 left-1/2 h-[500px] w-[500px] -translate-x-1/2 rounded-full bg-[#7ed957]/[0.05] blur-[140px]"
      />
      <div className="relative mx-auto max-w-6xl px-4 py-20 sm:px-6 lg:px-8 lg:py-28">
        <div className="mx-auto mb-12 max-w-2xl text-center">
          <span className="mb-4 inline-block rounded-full border border-white/15 px-3 py-1 font-mono text-[10px] uppercase tracking-widest text-white/65">
            Full comparison
          </span>
          <h2 className="text-balance text-4xl font-black tracking-tight sm:text-5xl">
            <span className="bg-gradient-to-br from-[#7ed957] via-[#00d4ff] to-[#a78bfa] bg-clip-text text-transparent">
              Every feature, every tier.
            </span>
          </h2>
        </div>

        <div className="overflow-x-auto rounded-2xl border border-white/10 bg-white/[0.015] backdrop-blur">
          <table className="w-full min-w-[760px] border-collapse text-left">
            <thead>
              <tr className="border-b border-white/10">
                <th className="sticky left-0 z-10 bg-[#020810] px-5 py-5 align-bottom">
                  <span className="font-mono text-[10px] uppercase tracking-widest text-white/40">Feature</span>
                </th>
                {cols.map((t) => (
                  <th
                    key={t.slug}
                    className={`px-4 py-5 text-center align-bottom ${t.highlight ? 'bg-[#7ed957]/[0.06]' : ''}`}
                  >
                    <div className="text-sm font-black tracking-tight text-white">{t.name}</div>
                    <div className="mt-0.5 flex items-baseline justify-center gap-0.5">
                      <span
                        className={
                          t.highlight
                            ? 'bg-gradient-to-br from-[#7ed957] via-[#00d4ff] to-[#a78bfa] bg-clip-text text-lg font-black text-transparent'
                            : 'text-lg font-black text-white/85'
                        }
                      >
                        {t.price}
                      </span>
                      {t.cadence && t.cadence.startsWith('/') && (
                        <span className="text-[10px] text-white/45">/mo</span>
                      )}
                    </div>
                    {t.highlight && (
                      <div className="mt-1 font-mono text-[9px] font-bold uppercase tracking-wider text-[#7ed957]">
                        Popular
                      </div>
                    )}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {GROUPS.map((g) => (
                <Fragment key={g.label}>
                  <tr className="bg-white/[0.02]">
                    <td
                      colSpan={5}
                      className="sticky left-0 px-5 py-2.5 font-mono text-[10px] font-bold uppercase tracking-widest text-[#7ed957]/80"
                    >
                      {g.label}
                    </td>
                  </tr>
                  {g.rows.map((row) => (
                    <tr key={row.feat} className="border-t border-white/[0.06] transition-colors hover:bg-white/[0.02]">
                      <td className="sticky left-0 z-10 bg-[#020810] px-5 py-3 text-sm text-white/70">{row.feat}</td>
                      {row.cells.map((c, i) => (
                        <td
                          key={i}
                          className={`px-4 py-3 text-center ${cols[i]?.highlight ? 'bg-[#7ed957]/[0.04]' : ''}`}
                        >
                          <CellValue value={c} accent={!!cols[i]?.highlight} />
                        </td>
                      ))}
                    </tr>
                  ))}
                </Fragment>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  )
}
