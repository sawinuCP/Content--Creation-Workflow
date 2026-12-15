/**
 * Regenerates docs/REMAINING_WORK.md from docs/MASTER_TRACKER.json.
 * Also writes docs/STATE_REPORT.md with generation date and status counts.
 * Fails (exits non-zero) if a status is outside the approved vocabulary or
 * if the per-status counts do not add up to the row count.
 */

import * as fs from 'node:fs'
import * as path from 'node:path'

const REPO = fs.realpathSync('.')
const JSON_PATH = path.join(REPO, 'docs', 'MASTER_TRACKER.json')
const MD_PATH = path.join(REPO, 'docs', 'REMAINING_WORK.md')

const ALL_STATUSES = [
  'DONE_VERIFIED',
  'REPORTED_DONE',
  'PARTIAL',
  'NOT_STARTED',
  'PARKED_API',
  'BLOCKED_USER',
  'BLOCKED_AGENT',
  'DEFERRED',
  'DROPPED',
  'EXTRA',
]

interface TrackerRow {
  id: string
  task: string
  status: string
  evidence?: string
  owner?: string
  effort?: string
}

interface Phase {
  id: string
  rows: TrackerRow[]
}

const json = JSON.parse(fs.readFileSync(JSON_PATH, 'utf-8')) as {
  phases: Array<{ id: string; rows: TrackerRow[] }>
}
const phases: Phase[] = (json.phases || []).map((p) => ({ id: p.id, rows: p.rows || [] }))
const TOTAL_ROWS = phases.reduce((sum, p) => sum + p.rows.length, 0)

// Validate the vocabulary before writing anything.
const invalid: string[] = []
for (const p of phases) {
  for (const r of p.rows) {
    if (!ALL_STATUSES.includes(r.status)) invalid.push(`${r.id} (${r.status})`)
  }
}
if (invalid.length > 0) {
  console.error(`Invalid status for ${invalid.length} row(s): ${invalid.join(', ')}`)
  process.exit(1)
}

function statusCounts(rows: TrackerRow[]): Record<string, number> {
  const c: Record<string, number> = {}
  for (const s of ALL_STATUSES) c[s] = 0
  for (const r of rows) c[r.status] += 1
  return c
}

const GLOBAL_TOTALS: Record<string, number> = {}
for (const s of ALL_STATUSES) GLOBAL_TOTALS[s] = 0
for (const p of phases) {
  const s = statusCounts(p.rows)
  for (const t of ALL_STATUSES) GLOBAL_TOTALS[t] += s[t]
}

const counted = Object.values(GLOBAL_TOTALS).reduce((a, b) => a + b, 0)
if (counted !== TOTAL_ROWS) {
  console.error(`ROW COUNT MISMATCH: statuses total ${counted}, rows ${TOTAL_ROWS}`)
  process.exit(1)
}

function cell(text: string, max = 220): string {
  let oneLine = text.replace(/\s+/g, ' ').trim()
  if (oneLine.length > max) oneLine = oneLine.slice(0, max - 1) + '…'
  return oneLine.replace(/\|/g, '\\|')
}

const lines: string[] = []
lines.push('# Remaining Work')
lines.push('')
lines.push('Generated from `docs/MASTER_TRACKER.json` by `npm run tracker:summary`. Do not edit by hand.')
lines.push('')
lines.push(`Rows: ${TOTAL_ROWS} across ${phases.length} phases.`)
lines.push('')
lines.push('## Status x Phase')
lines.push('')

const header = ['Phase', ...ALL_STATUSES, 'Total']
lines.push(`| ${header.join(' | ')} |`)
lines.push(`|${header.map((h) => (h === 'Phase' ? '---' : '---:')).join('|')}|`)

for (const p of phases) {
  const s = statusCounts(p.rows)
  const cells = [cell(p.id), ...ALL_STATUSES.map((t) => String(s[t])), String(p.rows.length)]
  lines.push(`| ${cells.join(' | ')} |`)
}

lines.push(`| **Totals** | ${ALL_STATUSES.map((t) => GLOBAL_TOTALS[t]).join(' | ')} | ${TOTAL_ROWS} |`)
lines.push('')
lines.push('## Open work')
lines.push('')
lines.push('Rows not marked DONE_VERIFIED, in tracker order. Evidence strings cite files under')
lines.push('`docs/AUDIT_EVIDENCE/` where a measurement exists.')
lines.push('')
lines.push('| ID | Status | Task | Evidence |')
lines.push('|---|---|---|---|')

let open = 0
for (const p of phases) {
  for (const r of p.rows) {
    if (r.status === 'DONE_VERIFIED' || r.status === 'DROPPED') continue
    open += 1
    lines.push(`| ${cell(r.id, 20)} | ${r.status} | ${cell(r.task)} | ${cell(r.evidence || '')} |`)
  }
}

lines.push('')
lines.push(`Open rows: ${open}.`)
lines.push('')

fs.writeFileSync(MD_PATH, lines.join('\n'), 'utf-8')

// Also write docs/STATE_REPORT.md
const stateReportLines: string[] = []
stateReportLines.push(`Generated from docs/MASTER_TRACKER.json. Do not edit by hand.`)
stateReportLines.push(`Generated on ${new Date().toISOString().split('T')[0]}`)
const statusNames = ['DONE_VERIFIED', 'PARTIAL', 'NOT_STARTED', 'PARKED_API', 'BLOCKED_USER', 'BLOCKED_AGENT']
stateReportLines.push(`${statusNames.map(s => `${s}: ${GLOBAL_TOTALS[s]}`).join(' / ')}`)
stateReportLines.push('')
stateReportLines.push('## Status x Phase (same as REMAINING_WORK.md)')
stateReportLines.push('')
stateReportLines.push(lines.slice(88).join('\n')) // copy the phase table from REMAINING_WORK.md
stateReportLines.push('')
stateReportLines.push('## Open work')
stateReportLines.push('')
stateReportLines.push('Rows not marked DONE_VERIFIED, in tracker order. Evidence strings cite files under')
stateReportLines.push('`docs/AUDIT_EVIDENCE/` where a measurement exists.')
stateReportLines.push('')
stateReportLines.push(lines.slice(107).join('\n')) // copy the open work table

fs.writeFileSync(path.join(REPO, 'docs', 'STATE_REPORT.md'), stateReportLines.join('\n'), 'utf-8')

console.log(`Wrote ${MD_PATH}`)
console.log(`Wrote docs/STATE_REPORT.md`)
console.log(`Rows: ${TOTAL_ROWS} across ${phases.length} phases (open: ${open})`)
console.log(`DONE_VERIFIED: ${GLOBAL_TOTALS['DONE_VERIFIED']}`)
console.log(`PARTIAL: ${GLOBAL_TOTALS['PARTIAL']}`)
console.log(`NOT_STARTED: ${GLOBAL_TOTALS['NOT_STARTED']}`)
console.log(`PARKED_API: ${GLOBAL_TOTALS['PARKED_API']}`)
console.log(`BLOCKED_USER: ${GLOBAL_TOTALS['BLOCKED_USER']}`)
console.log(`BLOCKED_AGENT: ${GLOBAL_TOTALS['BLOCKED_AGENT']}`)
