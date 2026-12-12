import type { ArtifactKind, ProjectState } from "./states.js";
import type { FormatId } from "./formats.js";

export type ArtifactRef = {
  kind: ArtifactKind;
  path: string;
  sha256: string;
  version: number;
  stale?: boolean;
};

export type ApprovalRecord = {
  artifact: string;
  kind: ArtifactKind;
  sha256: string;
  approvedAt: string;
  approvedBy: "local-user";
};

export type ProjectError = {
  stage: ProjectState;
  message: string;
  at: string;
  retryable: boolean;
};

export type ProjectRecord = {
  schemaVersion: "1.0";
  projectId: string;
  title: string;
  state: ProjectState;
  createdAt: string;
  updatedAt: string;
  language: string;
  locale: string;
  factual: boolean;
  currentArtifacts: Partial<Record<ArtifactKind, ArtifactRef>>;
  approvals: ApprovalRecord[];
  lastError?: ProjectError;
  revisionTarget?: ArtifactKind;
  failedStage?: ProjectState;
  previousState?: ProjectState;
  /** v3 additive metadata; absent on legacy projects. */
  fixture?: boolean;
  format?: FormatId;
  v3?: {
    claimLedgerPath?: string;
    claimApprovalPath?: string;
    publishPackPath?: string;
    themeId?: string;
  };
};

export type CreativeBrief = {
  schemaVersion: "1.0";
  version: number;
  idea: string;
  message: string;
  audience: string;
  objective: string;
  cta: string;
  targetDurationMs: number;
  language: string;
  locale: string;
  factual: boolean;
  tone: string;
  pace: string;
  visualStyle: string;
  narrationVoice: string;
  sourceMaterial: string;
  availableLocalMedia: string[];
  exclusions: string[];
  questions?: string[];
};

export type SourceDocument = {
  id: string;
  title: string;
  path: string;
  sha256: string;
  retrievedAt?: string;
  untrusted: true;
  url?: string;
  kind: "text" | "markdown" | "pdf-extracted" | "url-metadata";
};

export type EvidenceExcerpt = {
  id: string;
  sourceId: string;
  text: string;
  untrusted: true;
};

export type ResearchIndex = {
  schemaVersion: "1.0";
  sources: SourceDocument[];
  excerpts: EvidenceExcerpt[];
};

export type ScriptTreatment = {
  id: string;
  title: string;
  hook: string;
  promise: string;
  angle: string;
};

export type TreatmentSet = {
  schemaVersion: "1.0";
  version: number;
  selectedId?: string;
  treatments: ScriptTreatment[];
};

export type PronunciationOverride = {
  surface: string;
  replacement: string;
  note?: string;
};

export type RevisionComment = {
  at: string;
  artifactKind: ArtifactKind;
  version: number;
  comment: string;
};

export type AuditionRecord = {
  schemaVersion: "1.0";
  scriptPath: string;
  scriptSha256: string;
  wavPath: string;
  engine: "kokoro" | "ffmpeg-placeholder" | "windows-sapi";
  durationMs: number;
  wordCount: number;
  wpm: number;
  pronunciationCandidates: PronunciationOverride[];
};

export type ClaimEvidence = {
  claimId: string;
  text: string;
  evidenceIds: string[];
};

export type ScriptVersion = {
  schemaVersion: "1.0";
  version: number;
  treatmentTitle: string;
  spokenText: string;
  beats: Array<{ id: string; purpose: string; text: string }>;
  claims: ClaimEvidence[];
  selectedTreatmentId?: string;
  estimatedDurationMs?: number;
  measuredAuditionMs?: number;
  pronunciationOverrides?: PronunciationOverride[];
};

export type CaptionWord = {
  text: string;
  startMs: number;
  endMs: number;
};

export type CaptionPage = {
  startMs: number;
  endMs: number;
  lines: string[];
};

export type CaptionTrack = {
  schemaVersion: "1.0";
  alignmentEngine: string;
  alignmentVersion: string;
  durationMs: number;
  words: CaptionWord[];
  pages: CaptionPage[];
};

export type NarrationChunk = {
  id: string;
  text: string;
  hash: string;
  wavPath: string;
  startMs: number;
  endMs: number;
  cached: boolean;
};

export type NarrationResult = {
  schemaVersion: "1.0";
  audioPath: string;
  sampleRate: number;
  durationMs: number;
  chunks: NarrationChunk[];
  modelId: string;
  modelVersion: string;
  voice: string;
  speed: number;
  promotedAudition: boolean;
  voiceKind: "synthetic-catalog" | "cloned";
  consentPath?: string;
  integratedLufs?: number;
  truePeakDb?: number;
  silenceWarnings: string[];
};

export type VoiceConsent = {
  speakerName: string;
  grantedAt: string;
  grantedBy: string;
};

export type UsageLedgerEntry = {
  at: string;
  stage: string;
  model: string;
  inputTokens: number;
  outputTokens: number;
  cacheReadTokens?: number;
  estimatedCostUsd: number;
  requestId?: string;
  batch?: boolean;
};

export type StoryboardScene = {
  id: string;
  startMs: number;
  endMs: number;
  narrationText: string;
  visualPurpose: string;
  overlayText: string;
  motion: string;
  fit: "cover" | "contain";
  transitionOut: "cut" | "dissolve";
  templateId: string;
  assetId?: string;
  locked?: boolean;
  fallbackVisual: string;
};

export type StoryboardVersion = {
  schemaVersion: "1.0";
  version: number;
  templateId: string;
  durationMs: number;
  captionSha256: string;
  narrationSha256: string;
  scenes: StoryboardScene[];
};

export type AssetRecord = {
  id: string;
  kind: "image" | "video" | "music" | "sfx" | "font" | "generated";
  path: string;
  sha256: string;
  source: string;
  license: string;
  retrievedAt: string;
  attribution?: string;
  locked?: boolean;
  width?: number;
  height?: number;
};

export type AssetLedger = {
  schemaVersion: "1.0";
  assets: AssetRecord[];
};

export type ProductionManifest = {
  schemaVersion: "1.1";
  projectId: string;
  output: {
    width: 1080;
    height: 1920;
    fps: 30;
    durationMs: number;
    videoCodec: "h264";
    audioCodec: "aac";
    path: string;
  };
  audio: {
    narration: string;
    music?: string;
    musicGainDb?: number;
    sfx?: string[];
    sfxGainDb?: number;
    duckUnderNarration: boolean;
    targetIntegratedLufs: number;
    truePeakCeilingDb: number;
  };
  captions: {
    source: string;
    burnIn: boolean;
    exportSrt: boolean;
    style: string;
  };
  scenes: Array<{
    id: string;
    startMs: number;
    endMs: number;
    asset: string;
    fit: "cover" | "contain";
    motion: string;
    overlayText?: string;
    transitionOut: string;
  }>;
};

export type MediaProductionMode = "validate-only" | "preview" | "final";

export type MediaProductionRequest = {
  projectRoot: string;
  manifestPath: string;
  mode: MediaProductionMode;
  /** CLI-only override; the model-facing tool never sets this. */
  renderer?: RendererId;
};

export type MediaProductionResult = {
  status: "succeeded" | "failed";
  outputPath?: string;
  subtitlePath?: string;
  coverPath?: string;
  reportPath: string;
  durationMs?: number;
  integratedLufs?: number;
  truePeakDb?: number;
  checksum?: string;
  warnings: string[];
  errors: string[];
};

export type RendererId = "ffmpeg" | "remotion-docker";

export type RenderReport = {
  schemaVersion: "1.0";
  mode: MediaProductionMode;
  compositor: "ffmpeg-filtergraph" | "remotion-docker";
  remotionContractVersion: "4.0.548";
  ffmpegVersion: string;
  ffprobeVersion: string;
  width: number;
  height: number;
  fps: number;
  durationMs: number;
  stages: string[];
  outputPath?: string;
  checksum?: string;
  warnings: string[];
  renderer?: {
    id: RendererId;
    version: string;
    image?: string;
    imageDigest?: string;
    renderMs?: number;
    chromiumVersion?: string;
  };
};

export type RenderJobStatus = "queued" | "running" | "succeeded" | "failed" | "cancelled";

export type RenderJob = {
  schemaVersion: "1.0";
  jobId: string;
  projectId: string;
  mode: MediaProductionMode;
  renderer: RendererId;
  status: RenderJobStatus;
  progress: number;
  message?: string;
  frame?: number;
  totalFrames?: number;
  createdAt: string;
  startedAt?: string;
  finishedAt?: string;
  result?: MediaProductionResult;
  error?: string;
  logPath: string;
};

export type QCFinding = {
  code: string;
  severity: "error" | "warning";
  message: string;
};

export type QCReport = {
  schemaVersion: "1.0";
  passed: boolean;
  findings: QCFinding[];
  width?: number;
  height?: number;
  fps?: number;
  durationMs?: number;
  videoCodec?: string;
  audioCodec?: string;
  pixelFormat?: string;
  fileSizeBytes?: number;
  checksum?: string;
  seekable?: boolean;
  integratedLufs?: number;
  truePeakDb?: number;
};

export const BRIEF_REQUIRED_FIELDS: (keyof CreativeBrief)[] = [
  "idea",
  "message",
  "audience",
  "objective",
  "cta",
  "targetDurationMs",
  "language",
  "factual",
  "tone",
];
