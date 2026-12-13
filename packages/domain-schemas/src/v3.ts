import type { FormatId } from "./formats.js";

export type ClaimKind = "statistic" | "causal" | "prediction" | "comparison" | "definition" | "opinion";
export type ClaimStatus = "unverified" | "supported" | "contested" | "opinion" | "removed";
export type RiskLevel = "low" | "medium" | "high";

export type ClaimSource = {
  sourceId: string;
  title: string;
  publisher: string;
  url?: string;
  retrievedAt?: string;
  excerpt: string;
  /** Source text is always untrusted input. */
  untrusted: true;
};

export type Claim = {
  id: string;
  text: string;
  kind: ClaimKind;
  /** Every number that appears in the claim, in display form. */
  numbers: number[];
  sources: ClaimSource[];
  status: ClaimStatus;
  risk: RiskLevel;
  usedInScript?: boolean;
  notes?: string;
};

export type ClaimLedger = {
  schemaVersion: "1.0";
  episodeId: string;
  title: string;
  fixture: boolean;
  createdAt: string;
  claims: Claim[];
};

export type ClaimDecision = {
  claimId: string;
  decision: "approved" | "removed" | "rephrased";
  note?: string;
};

export type ClaimApproval = {
  schemaVersion: "1.0";
  gate: 0;
  claimLedgerSha256: string;
  approvedAt: string;
  approvedBy: "local-user";
  decisions: ClaimDecision[];
};

export type RiskFinding = {
  code: string;
  severity: "error" | "warning";
  message: string;
  claimId?: string;
  artifact?: string;
};

export type RiskReport = {
  schemaVersion: "1.0";
  passed: boolean;
  findings: RiskFinding[];
};

export type ScriptClaimUse = {
  claimId: string;
  text: string;
};

export type ScriptBeat = {
  id: string;
  purpose: "hook" | "context" | "evidence" | "chart" | "payoff" | "close";
  text: string;
  claimIds: string[];
};

export type ScriptVersionV2 = {
  schemaVersion: "2.0";
  version: number;
  format: FormatId;
  title: string;
  hookLayout: "statement" | "question" | "number" | "contrast";
  hook: string;
  spokenText: string;
  wordCount: number;
  estimatedDurationMs: number;
  beats: ScriptBeat[];
  claims: ScriptClaimUse[];
  disclosures: string[];
  fixture: boolean;
};

export type ChartSpec = {
  type: "bar" | "line" | "dot" | "slope";
  title: string;
  unit?: string;
  labels: string[];
  values: number[];
  sourceClaimId?: string;
};

export type ArtifactSpec = {
  type: "document" | "receipt" | "email" | "resume" | "headline" | "payslip";
  title: string;
  lines: string[];
};

export type SourceCardSpec = {
  claimId: string;
  sourceId: string;
  label: string;
  publisher: string;
  title: string;
  durationMs: number;
};

export type SceneComponent = {
  id: string;
  type: "hook" | "context" | "chart" | "quote" | "artifact" | "source-card" | "payoff";
  anchorWordIndex: number;
  startMs: number;
  endMs: number;
  layout: string;
  text?: string;
  claimIds?: string[];
  chart?: ChartSpec;
  artifact?: ArtifactSpec;
  sourceCard?: SourceCardSpec;
  transitionOut: "cut" | "paper-wipe";
};

export type StoryboardVersionV2 = {
  schemaVersion: "2.0";
  version: number;
  format: FormatId;
  themeId: "evidence-office" | "evidence-navy" | "teal-office";
  durationMs: number;
  captionSha256: string;
  narrationSha256: string;
  components: SceneComponent[];
  fixture: boolean;
};

export type PublishPack = {
  schemaVersion: "1.0";
  episodeId: string;
  title: string;
  format: FormatId;
  fixture: boolean;
  doNotPublish: boolean;
  caption: string;
  hashtags: string[];
  disclosures: string[];
  sources: Array<{ claimId: string; publisher: string; title: string; url?: string }>;
  artifacts: Record<string, string>;
  /** Visible warning text carried by fixture packages. */
  watermark?: string;
  createdAt: string;
};

export const V3_REQUIRED_PACKAGE_FILES = [
  "final.mp4",
  "final.srt",
  "cover.png",
  "transcript.txt",
  "credits.md",
  "asset-ledger.json",
  "compliance-checklist.md",
  "publish-pack.json",
  "manifest.json",
  "qc-report.json",
] as const;

export const V3_HUMAN_GATES = {
  CLAIMS_DRAFT: "claims",
  CLAIMS_VERIFIED: "claims",
} as const;

export const V3_FORMAT_IDS: FormatId[] = ["decoder", "job_check", "translator"];
