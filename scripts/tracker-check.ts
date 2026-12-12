/**
 * Validates the master tracker JSON.
 * Checks: 196+ rows, all IDs unique, statuses valid, evidence where required.
 */

import * as fs from 'node:fs'
import * as path from 'node:path'

const REPO = fs.realpathSync('.')
const JSON_PATH = path.join(REPO, 'docs', 'MASTER_TRACKER.json')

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

// Valid approved statuses
const VALID_STATUSES = [
  'DONE_VERIFIED',
  'REPORTED_DONE',
  'PARTIAL',
  'NOT_STARTED',
  'PARKED_API',
  'BLOCKED_USER',
  'BLOCKED_AGENT',
  'DEFERRED',
  'DROPPED',
  'EXTRA'
]

function isValidStatus(s: string): s is keyof typeof VALID_STATUSES {
  return VALID_STATUSES.includes(s)
}

try {
  const jsonStr = fs.readFileSync(JSON_PATH, 'utf-8')
  const json = JSON.parse(jsonStr)

  // Collect all rows across all phases
  let allRows: TrackerRow[] = []
  for (const [key, phaseData] of Object.entries(json.phases) as [string, any][]) {
    const phaseRows: TrackerRow[] = phaseData.rows.map((r: any) => ({
      id: r.id,
      status: r.status,
      phase: parseInt(key, 10),
      evidence: r.evidence
    }))
    allRows = allRows.concat(phaseRows)
  }

  // 1. Check total row count
  const expectedTotal = 236 // 196 original + 40 Phase 14
  if (allRows.length !== expectedTotal) {
    console.error(`FAIL: Expected ${expectedTotal} rows, got ${allRows.length}`)
    process.exit(1)
  }

  // 2. Check all IDs are unique
  const ids = allRows.map(r => r.id)
  const uniqueIds = new Set(ids)
  if (uniqueIds.size !== ids.length) {
    console.error('FAIL: Duplicate IDs found')
    process.exit(1)
  }

  // 3. Check all statuses are valid
  for (const r of allRows) {
    if (!isValidStatus(r.status)) {
      console.error(`FAIL: Invalid status "${r.status}" for row ${r.id}`)
      process.exit(1)
    }
  }

  // 4. Check evidence where required (DONE_VERIFIED rows should have evidence)
  for (const r of allRows) {
    if (r.status === 'DONE_VERIFIED' && !r.evidence) {
      console.error(`FAIL: Row ${r.id} is DONE_VERIFIED but has no evidence`)
      process.exit(1)
    }
  }

  console.log(`✓ tracker:check PASSED: ${allRows.length} rows validated; all IDs unique; statuses valid; evidence where required`)
  process.exit(0)

} catch (error) {
  console.error(`FAIL: Error reading tracker: ${error}`)
  process.exit(1)
}