/**
 * Computes the status × phase table from MASTER_TRACKER.json.
 * Fails (exits non-zero) if totals do not equal the row count.
 * Writes a fresh REMAINING_WORK.md from the JSON.
 */

import * as fs from 'node:fs'
import * as path from 'node:path'

const REPO = fs.realpathSync('.')
const JSON_PATH = path.join(REPO, 'docs', 'MASTER_TRACKER.json')
const MD_PATH = path.join(REPO, 'docs', 'REMAINING_WORK.md')

interface TrackerRow {
  id: string
  status: string
  phase: number
  evidence?: string
}

interface PhaseRows {
  phase: number
  rows: TrackerRow[]
}

const json = JSON.parse(fs.readFileSync(JSON_PATH, 'utf-8'))

// Collect rows per phase
const phases: PhaseRows[] = []
for (const [key, phaseData] of Object.entries(json.phases) as [string, any][]) {
  const p = parseInt(key, 10)
  phases.push({
    phase: p,
    rows: (phaseData.rows || []).map((r: any) => ({
      id: r.id,
      status: r.status,
      phase: p,
      evidence: r.evidence,
    })),
  })
}

// All possible statuses (the approved vocabulary)
const ALL_STATUSES = ['DONE_VERIFIED', 'REPORTED_DONE', 'PARTIAL', 'NOT_STARTED', 'PARKED_API', 'BLOCKED_USER', 'BLOCKED_AGENT', 'DEFERRED', 'DROPPED', 'EXTRA']

// Count statuses in a row list
function statusCounts(rows: TrackerRow[]): Record<string, number> {
  const c: Record<string, number> = {}
  for (const r of rows) { c[r.status] = (c[r.status] || 0) + 1 }
  return c
}

// Total rows
const TOTAL_ROWS = phases.reduce((s, p) => s + p.rows.length, 0)

// Compute global totals from JSON (source of truth)
const GLOBAL_TOTALS: Record<string, number> = {}
for (const s of ALL_STATUSES) GLOBAL_TOTALS[s] = 0
for (const p of phases) {
  const s = statusCounts(p.rows)
  for (const t of ALL_STATUSES) GLOBAL_TOTALS[t] += (s[t] || 0)
}

// Validate
if (Object.values(GLOBAL_TOTALS).reduce((a, b) => a + b, 0) !== TOTAL_ROWS) {
  console.error(`ROW COUNT MISMATCH: ${Object.values(GLOBAL_TOTALS).reduce((a, b) => a + b, 0)} vs ${TOTAL_ROWS}`)
  process.exit(1)
}

// Build markdown table string
function buildMarkdown(): string {
  let lines: string[] = []

  // Header
  lines.push('| Phase |')
  for (const s of ALL_STATUSES) lines.push(` ${s} |`)
  lines.push('|')

  // Separator
  lines.push('|-------|')
  for (const s of ALL_STATUSES) lines.push('---:|')
  lines.push('|')

  // Per-phase rows
  for (const p of phases) {
    const s = statusCounts(p.rows)
    lines.push(`| ${p.phase}: SAFE rect |`)
    for (const t of ALL_STATUSES) lines.push(` ${s[t] || 0} |`)
    lines.push('|')
  }

  // Totals row
  lines.push('| **Totals** |')
  for (const t of ALL_STATUSES) lines.push(` ${GLOBAL_TOTALS[t] || 0} |`)
  lines.push('|')

  return lines.join('\n') + '\n'
}

const mdGenerated = buildMarkdown()

// Read existing REMAINING_WORK.md and replace the table section
const existingMd = fs.readFileSync(MD_PATH, 'utf-8')

// Find and replace the table section
const tableStart = existingMd.indexOf('| Phase |')
if (tableStart === -1) {
  console.error('Could not find table section in REMAINING_WORK.md')
  process.exit(1)
}

const tableEnd = existingMd.lastIndexOf('|') + 1
if (tableEnd <= tableStart) {
  console.error('Could not find end of table in REMAINING_WORK.md')
  process.exit(1)
}

const beforeTable = existingMd.slice(0, tableStart)
const afterTable = existingMd.slice(tableEnd)

const newMd = beforeTable + mdGenerated + '\n' + afterTable

// Write the new markdown
fs.writeFileSync(MD_PATH, newMd)

console.log(`Tracker summary complete: ${TOTAL_ROWS} rows across ${phases.length} phases`)
console.log(`DONE_VERIFIED: ${GLOBAL_TOTALS['DONE_VERIFIED'] || 0}`)
console.log(`PARKED_API: ${GLOBAL_TOTALS['PARKED_API'] || 0}`)
console.log(`BLOCKED_USER: ${GLOBAL_TOTALS['BLOCKED_USER'] || 0}`)
console.log(`BLOCKED_AGENT: ${GLOBAL_TOTALS['BLOCKED_AGENT'] || 0}`)
console.log('Generated first 15 lines of table:')
const genLines = mdGenerated.split('\n')
for (let i = 0; i < 15; i++) { console.log(genLines[i]) }