import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";

type ProjectRecord = {
  projectId: string;
  title: string;
  state: string;
  factual: boolean;
  fixture?: boolean;
};

type Capabilities = {
  docker?: { available: boolean; version?: string };
  mfa?: { mode?: string; modelsReady?: boolean; image?: string };
  remotion?: {
    enabled?: boolean;
    available?: boolean;
    imagePresent?: boolean;
    image?: string;
    imageDigest?: string;
  };
};

type Detail = {
  record: ProjectRecord;
  brief?: Record<string, unknown> & {
    idea?: string;
    message?: string;
    audience?: string;
    objective?: string;
    cta?: string;
    tone?: string;
    targetDurationMs?: number;
    narrationVoice?: string;
  };
  research?: { sources?: Array<{ id: string; title: string }> };
  versions?: Array<{ version: number }>;
  script?: { spokenText?: string; treatmentTitle?: string };
  narration?: {
    durationMs?: number;
    audioPath?: string;
    chunks?: Array<{ id: string; cached?: boolean }>;
  };
  captions?: {
    words?: Array<{ text: string; startMs: number; endMs: number }>;
    pages?: Array<{ lines: string[] }>;
  };
  storyboard?: {
    templateId?: string;
    scenes?: Array<{
      id: string;
      startMs: number;
      endMs: number;
      overlayText?: string;
      assetId?: string;
      locked?: boolean;
      motion?: string;
      fit?: string;
      fallbackVisual?: string;
    }>;
  };
  ledger?: {
    assets?: Array<{
      id: string;
      license?: string;
      path?: string;
      kind?: string;
      source?: string;
      attribution?: string;
    }>;
  };
  manifest?: { output?: { durationMs?: number } };
  qc?: { passed?: boolean; findings?: Array<{ severity?: string; message?: string }> };
  renderReport?: { renderer?: { id?: string; renderMs?: number; image?: string } };
  preview?: { path?: string } | null;
  final?: { path?: string } | null;
  stale?: string[];
  inventory?: Array<{ path: string; present: boolean }>;
  compliance?: string | null;
  lastError?: { message?: string; stage?: string } | null;
  outputDir?: string;
  fixture?: boolean;
  fixtureWarning?: string | null;
};

const PIPELINE = [
  "BRIEF_DRAFT",
  "BRIEF_APPROVED",
  "SCRIPT_DRAFT",
  "SCRIPT_APPROVED",
  "CAPTIONS_READY",
  "STORYBOARD_APPROVED",
  "PRODUCTION_MANIFEST_READY",
  "PREVIEW_RENDERED",
  "PREVIEW_APPROVED",
  "QC_PASSED",
  "DELIVERED",
];

const TABS = [
  "Brief",
  "Sources",
  "Script",
  "Narration",
  "Captions",
  "Storyboard",
  "Render",
  "Package",
] as const;
type Tab = (typeof TABS)[number];

async function api<T = unknown>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, {
    ...init,
    headers: { "content-type": "application/json", ...(init?.headers ?? {}) },
  });
  const text = await res.text();
  let data: unknown = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }
  if (!res.ok) {
    const msg =
      (data && typeof data === "object" && "error" in data
        ? String((data as { error?: unknown }).error)
        : null) || `Request failed (${res.status})`;
    throw new Error(msg);
  }
  return data as T;
}

function stateTone(state: string): string {
  if (state === "DELIVERED" || state === "QC_PASSED") return "green";
  if (state.includes("APPROVED") || state === "CAPTIONS_READY") return "blue";
  if (state.includes("DRAFT") || state === "PREVIEW_RENDERED") return "amber";
  return "gray";
}

function humanState(state: string): string {
  return state
    .toLowerCase()
    .split("_")
    .map((s) => s.charAt(0).toUpperCase() + s.slice(1))
    .join(" ");
}

export function App() {
  const [projects, setProjects] = useState<ProjectRecord[]>([]);
  const [capabilities, setCapabilities] = useState<Capabilities | null>(null);
  const [apiOnline, setApiOnline] = useState<boolean | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detail, setDetail] = useState<Detail | null>(null);
  const [tab, setTab] = useState<Tab>("Brief");

  const [newId, setNewId] = useState("");
  const [newTitle, setNewTitle] = useState("");
  const [newFactual, setNewFactual] = useState(false);
  const [creating, setCreating] = useState(false);

  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [renderer, setRenderer] = useState<"ffmpeg" | "remotion">("ffmpeg");
  const [job, setJob] = useState<{
    jobId?: string;
    status?: string;
    progress?: number;
    message?: string;
    error?: string;
    result?: { status?: string; errors?: string[] };
  } | null>(null);
  const pollRef = useRef<number | null>(null);

  const flash = useCallback((msg: string) => {
    setNotice(msg);
    window.setTimeout(() => setNotice((cur) => (cur === msg ? null : cur)), 3500);
  }, []);

  const refreshProjects = useCallback(async () => {
    try {
      const data = await api<{ projects: ProjectRecord[] }>("/api/projects");
      setProjects(data.projects ?? []);
      setApiOnline(true);
    } catch {
      setApiOnline(false);
    }
  }, []);

  const loadHealth = useCallback(async () => {
    try {
      const data = await api<{ ok: boolean; capabilities?: Capabilities }>("/api/health");
      setCapabilities(data.capabilities ?? null);
      setApiOnline(Boolean(data.ok));
    } catch {
      setApiOnline(false);
    }
  }, []);

  useEffect(() => {
    void loadHealth();
    void refreshProjects();
    // Keep capabilities fresh: Docker/image status can change while the tab is open.
    const timer = window.setInterval(() => {
      void loadHealth();
    }, 15000);
    return () => window.clearInterval(timer);
  }, [loadHealth, refreshProjects]);

  const openProject = useCallback(async (pid: string) => {
    setError(null);
    setJob(null);
    try {
      const data = await api<Detail>(`/api/projects/${encodeURIComponent(pid)}`);
      setSelectedId(pid);
      setDetail(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setSelectedId(pid);
      setDetail(null);
    }
  }, []);

  const reloadDetail = useCallback(async () => {
    if (!selectedId) return;
    try {
      const data = await api<Detail>(`/api/projects/${encodeURIComponent(selectedId)}`);
      setDetail(data);
    } catch {
      /* keep current */
    }
  }, [selectedId]);

  // Poll a running job.
  useEffect(() => {
    if (!selectedId || !job || (job.status !== "queued" && job.status !== "running")) {
      if (pollRef.current) {
        window.clearInterval(pollRef.current);
        pollRef.current = null;
      }
      return;
    }
    const jobId = job.jobId;
    if (!jobId) return;
    const timer = window.setInterval(async () => {
      try {
        const data = await api<{ job: typeof job }>(
          `/api/projects/${encodeURIComponent(selectedId)}/jobs/${encodeURIComponent(jobId)}`,
        );
        const next = data.job;
        setJob(next);
        if (next && (next.status === "succeeded" || next.status === "failed" || next.status === "cancelled")) {
          window.clearInterval(timer);
          pollRef.current = null;
          await reloadDetail();
          await refreshProjects();
          if (next.status === "succeeded") flash("Render finished");
          else if (next.status === "failed") setError(next.error || next.result?.errors?.join("; ") || "Render failed");
        }
      } catch {
        /* transient */
      }
    }, 1000);
    pollRef.current = timer;
    return () => {
      window.clearInterval(timer);
      if (pollRef.current === timer) pollRef.current = null;
    };
  }, [selectedId, job, reloadDetail, refreshProjects, flash]);

  const run = useCallback(
    async (label: string, action: () => Promise<void>, success?: string) => {
      setBusy(label);
      setError(null);
      try {
        await action();
        await reloadDetail();
        await refreshProjects();
        if (success) flash(success);
      } catch (e) {
        setError(e instanceof Error ? e.message : String(e));
      } finally {
        setBusy(null);
      }
    },
    [reloadDetail, refreshProjects, flash],
  );

  const createProject = useCallback(async () => {
    if (!newId.trim() || !newTitle.trim()) {
      setError("Project id and title are required.");
      return;
    }
    setCreating(true);
    setError(null);
    try {
      await api("/api/projects", {
        method: "POST",
        body: JSON.stringify({ id: newId.trim(), title: newTitle.trim(), factual: newFactual }),
      });
      await refreshProjects();
      await openProject(newId.trim());
      setNewId("");
      setNewTitle("");
      setNewFactual(false);
      flash("Project created");
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setCreating(false);
    }
  }, [newId, newTitle, newFactual, refreshProjects, openProject, flash]);

  const startRender = useCallback(
    async (mode: "validate-only" | "preview" | "final") => {
      if (!selectedId) return;
      setBusy(mode);
      setError(null);
      try {
        const data = await api<{ job: typeof job }>(
          `/api/projects/${encodeURIComponent(selectedId)}/produce?async=1`,
          { method: "POST", body: JSON.stringify({ mode, renderer }) },
        );
        setJob(data.job);
        flash(`${mode} started`);
      } catch (e) {
        setError(e instanceof Error ? e.message : String(e));
      } finally {
        setBusy(null);
      }
    },
    [selectedId, renderer, flash],
  );

  const p = (suffix: string) => `/api/projects/${encodeURIComponent(selectedId ?? "")}/${suffix}`;

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">
          <div className="brand-mark" aria-hidden="true">
            <span />
            <span />
            <span />
          </div>
          <div className="brand-text">
            <div className="brand-title">Content Workflow</div>
            <div className="brand-sub">Local-first shorts studio · 127.0.0.1 only</div>
          </div>
        </div>
        <div className="capabilities">
          <CapabilityChip
            label="API"
            tone={apiOnline === null ? "gray" : apiOnline ? "green" : "red"}
            value={apiOnline === null ? "checking" : apiOnline ? "online" : "offline"}
          />
          <CapabilityChip
            label="Docker"
            tone={capabilities?.docker?.available ? "green" : "gray"}
            value={capabilities?.docker?.available ? capabilities.docker.version ?? "ready" : "off"}
          />
          <CapabilityChip
            label="MFA"
            tone={capabilities?.mfa?.modelsReady ? "green" : "gray"}
            value={capabilities?.mfa?.modelsReady ? capabilities?.mfa?.mode ?? "ready" : "no models"}
          />
          <CapabilityChip
            label="Remotion"
            tone={
              capabilities?.remotion?.enabled
                ? "green"
                : capabilities?.remotion?.available
                  ? "green"
                  : capabilities?.remotion?.imagePresent === false
                    ? "red"
                    : "gray"
            }
            value={
              capabilities?.remotion?.enabled
                ? "default"
                : capabilities?.remotion?.available
                  ? "ready"
                  : capabilities?.remotion?.imagePresent === false
                    ? "image missing"
                    : "checking"
            }
            title={
              capabilities?.remotion?.image
                ? `${capabilities.remotion.image}${capabilities.remotion.available ? " · installed" : " · not found"}`
                : undefined
            }
          />
        </div>
      </header>

      <div className="layout">
        <aside className="sidebar">
          <div className="sidebar-head">
            <span className="sidebar-title">Projects</span>
            <button className="icon-btn" title="Refresh" onClick={() => void refreshProjects()}>
              ↻
            </button>
          </div>

          <div className="new-project">
            <label className="field-label">New project</label>
            <input
              className="input"
              placeholder="project-id"
              value={newId}
              onChange={(e) => setNewId(e.target.value)}
            />
            <input
              className="input"
              placeholder="Title"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
            />
            <label className="checkbox">
              <input type="checkbox" checked={newFactual} onChange={(e) => setNewFactual(e.target.checked)} />
              <span>Factual source</span>
            </label>
            <button className="btn btn-primary btn-block" disabled={creating} onClick={() => void createProject()}>
              {creating ? "Creating…" : "Create project"}
            </button>
          </div>

          <div className="project-list">
            {projects.length === 0 ? (
              <div className="sidebar-empty">No projects yet.</div>
            ) : (
              projects.map((proj) => (
                <button
                  key={proj.projectId}
                  className={"project-item" + (proj.projectId === selectedId ? " active" : "")}
                  onClick={() => void openProject(proj.projectId)}
                >
                  <span className="project-name">{proj.title || proj.projectId}</span>
                  <span className="project-meta">
                    <span className={"pill tone-" + stateTone(proj.state)}>{humanState(proj.state)}</span>
                    {proj.factual ? <span className="pill tone-gray">factual</span> : null}
                    {proj.fixture ? <span className="pill tone-amber">fixture</span> : null}
                  </span>
                </button>
              ))
            )}
          </div>
        </aside>

        <main className="main">
          {error ? (
            <div className="banner banner-error">
              <span>{error}</span>
              <button className="banner-close" onClick={() => setError(null)}>
                ×
              </button>
            </div>
          ) : null}
          {notice ? <div className="banner banner-ok">{notice}</div> : null}
          {detail?.fixtureWarning || detail?.fixture ? (
            <div className="banner banner-warn">
              <strong>{detail.fixtureWarning ?? "FIXTURE: DO NOT PUBLISH"}</strong>
              <span> Illustrative sample data. This package must not be published.</span>
            </div>
          ) : null}

          {!selectedId || !detail ? (
            <EmptyState />
          ) : (
            <ProjectView
              detail={detail}
              tab={tab}
              setTab={setTab}
              busy={busy}
              run={run}
              p={p}
              renderer={renderer}
              setRenderer={setRenderer}
              startRender={startRender}
              job={job}
              selectedId={selectedId}
              remotion={capabilities?.remotion}
            />
          )}
        </main>
      </div>
    </div>
  );
}

function CapabilityChip({
  label,
  value,
  tone,
  title,
}: {
  label: string;
  value: string;
  tone: "green" | "red" | "gray";
  title?: string;
}) {
  return (
    <span className={"cap-chip tone-" + tone} title={title}>
      <span className="dot" />
      <span className="cap-label">{label}</span>
      <span className="cap-value">{value}</span>
    </span>
  );
}

function EmptyState() {
  return (
    <div className="empty-state">
      <div className="empty-glyph" aria-hidden="true">
        🎬
      </div>
      <h1>Welcome to your studio</h1>
      <p>
        Select a project from the sidebar, or create a new one to begin. Everything runs locally on this machine —
        Docker, MFA alignment, and rendering.
      </p>
      <div className="empty-steps">
        <div className="empty-step">
          <span className="step-num">1</span>
          <span>Create a project</span>
        </div>
        <div className="empty-step">
          <span className="step-num">2</span>
          <span>Draft brief &amp; script</span>
        </div>
        <div className="empty-step">
          <span className="step-num">3</span>
          <span>Storyboard &amp; render</span>
        </div>
      </div>
    </div>
  );
}

type ProjectViewProps = {
  detail: Detail;
  tab: Tab;
  setTab: (t: Tab) => void;
  busy: string | null;
  run: (label: string, action: () => Promise<void>, success?: string) => Promise<void>;
  p: (suffix: string) => string;
  renderer: "ffmpeg" | "remotion";
  setRenderer: (r: "ffmpeg" | "remotion") => void;
  startRender: (mode: "validate-only" | "preview" | "final") => Promise<void>;
  job: {
    jobId?: string;
    status?: string;
    progress?: number;
    message?: string;
    error?: string;
    result?: { status?: string; errors?: string[] };
  } | null;
  selectedId: string;
  remotion?: {
    enabled?: boolean;
    available?: boolean;
    imagePresent?: boolean;
    image?: string;
    imageDigest?: string;
  };
};

function ProjectView(props: ProjectViewProps) {
  const { detail, tab, setTab } = props;
  const rec = detail.record;
  const idx = Math.max(0, PIPELINE.indexOf(rec.state));

  return (
    <div className="project-view">
      <div className="project-header">
        <div className="project-head-main">
          <h1>{rec.title || rec.projectId}</h1>
          <div className="project-head-meta">
            <span className="mono">{rec.projectId}</span>
            <span className={"pill tone-" + stateTone(rec.state)}>{humanState(rec.state)}</span>
            {rec.factual ? <span className="pill tone-gray">factual</span> : null}
            {detail.stale && detail.stale.length > 0 ? (
              <span className="pill tone-amber">stale: {detail.stale.join(", ")}</span>
            ) : null}
          </div>
        </div>
        <div className="progress-ring" title={`${idx + 1} of ${PIPELINE.length}`}>
          <span>{idx + 1}</span>
          <small>/{PIPELINE.length}</small>
        </div>
      </div>

      <div className="pipeline">
        {PIPELINE.map((step, i) => {
          const cls = i < idx ? "done" : i === idx ? "current" : "todo";
          return (
            <div key={step} className={"pipe-step " + cls}>
              <span className="pipe-dot" />
              <span className="pipe-label">{humanState(step)}</span>
            </div>
          );
        })}
      </div>

      <div className="segmented">
        {TABS.map((t) => (
          <button key={t} className={"segment" + (t === tab ? " active" : "")} onClick={() => setTab(t)}>
            {t}
          </button>
        ))}
      </div>

      <div className="tab-body">
        {tab === "Brief" ? <BriefTab {...props} /> : null}
        {tab === "Sources" ? <SourcesTab {...props} /> : null}
        {tab === "Script" ? <ScriptTab {...props} /> : null}
        {tab === "Narration" ? <NarrationTab {...props} /> : null}
        {tab === "Captions" ? <CaptionsTab {...props} /> : null}
        {tab === "Storyboard" ? <StoryboardTab {...props} /> : null}
        {tab === "Render" ? <RenderTab {...props} /> : null}
        {tab === "Package" ? <PackageTab {...props} /> : null}
      </div>
    </div>
  );
}

function SectionCard({
  title,
  description,
  children,
  actions,
}: {
  title: string;
  description?: string;
  children?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <section className="card">
      <div className="card-head">
        <div>
          <h2>{title}</h2>
          {description ? <p>{description}</p> : null}
        </div>
        {actions ? <div className="card-actions">{actions}</div> : null}
      </div>
      {children ? <div className="card-body">{children}</div> : null}
    </section>
  );
}

function BusyButton({
  onClick,
  busy,
  label,
  variant = "secondary",
}: {
  onClick: () => void;
  busy: string | null;
  label: string;
  variant?: "primary" | "secondary" | "danger";
}) {
  const isBusy = busy === label;
  return (
    <button className={"btn btn-" + variant} disabled={Boolean(busy)} onClick={onClick}>
      {isBusy ? "Working…" : label}
    </button>
  );
}

function BriefTab({ detail, busy, run, p }: ProjectViewProps) {
  const [idea, setIdea] = useState((detail.brief?.idea as string) ?? "");
  const brief = detail.brief;

  return (
    <SectionCard
      title="Creative brief"
      description="Define the core idea, audience and call to action. Approving the brief unlocks scripting."
      actions={
        <>
          <BusyButton busy={busy} label="Generate brief" variant="primary" onClick={() => void run("Generate brief", async () => {
            await api(p("brief/generate?mock=1"), { method: "POST", body: JSON.stringify({ idea }) });
          }, "Brief generated")} />
          <BusyButton busy={busy} label="Approve brief" onClick={() => void run("Approve brief", async () => {
            await api(p("approve/brief"), { method: "POST" });
          }, "Brief approved")} />
        </>
      }
    >
      <label className="field-label">Idea</label>
      <textarea
        className="textarea"
        rows={3}
        value={idea}
        onChange={(e) => setIdea(e.target.value)}
        placeholder="What is this short about?"
      />
      <div className="row-end">
        <BusyButton busy={busy} label="Save brief" onClick={() => void run("Save brief", async () => {
          await api(p("brief"), { method: "POST", body: JSON.stringify({ ...(brief ?? {}), idea }) });
        }, "Brief saved")} />
      </div>

      {brief ? (
        <div className="grid-2">
          <ReadField label="Message" value={String(brief.message ?? "—")} />
          <ReadField label="Audience" value={String(brief.audience ?? "—")} />
          <ReadField label="Objective" value={String(brief.objective ?? "—")} />
          <ReadField label="CTA" value={String(brief.cta ?? "—")} />
          <ReadField label="Tone" value={String(brief.tone ?? "—")} />
          <ReadField label="Target duration" value={`${brief.targetDurationMs ?? 0} ms`} />
        </div>
      ) : (
        <p className="muted">No brief yet. Generate one from the idea above.</p>
      )}
    </SectionCard>
  );
}

function SourcesTab({ detail, busy, run, p }: ProjectViewProps) {
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const sources = detail.research?.sources ?? [];

  return (
    <SectionCard
      title="Source material"
      description="Pasted text is treated as untrusted data — it never executes anything."
      actions={
        <BusyButton busy={busy} label="Import source" variant="primary" onClick={() => void run("Import source", async () => {
          await api(p("sources"), { method: "POST", body: JSON.stringify({ title, body }) });
          setTitle("");
          setBody("");
        }, "Source imported")} />
      }
    >
      <label className="field-label">Title</label>
      <input className="input" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Source title" />
      <label className="field-label">Body</label>
      <textarea className="textarea" rows={4} value={body} onChange={(e) => setBody(e.target.value)} placeholder="Paste source text or an excerpt" />
      <div className="divider" />
      {sources.length === 0 ? (
        <p className="muted">No sources imported.</p>
      ) : (
        <ul className="list">
          {sources.map((s) => (
            <li key={s.id} className="list-item">
              <span className="mono">{s.id}</span>
              <span>{s.title}</span>
            </li>
          ))}
        </ul>
      )}
    </SectionCard>
  );
}

function ScriptTab({ detail, busy, run, p }: ProjectViewProps) {
  const [spoken, setSpoken] = useState(detail.script?.spokenText ?? "");

  return (
    <SectionCard
      title="Script"
      description="Generate treatments and a spoken script, then approve Gate 1."
      actions={
        <>
          <BusyButton busy={busy} label="Treatments" onClick={() => void run("Treatments", async () => {
            await api(p("treatments/generate"), { method: "POST" });
          }, "Treatments generated")} />
          <BusyButton busy={busy} label="Generate script" variant="primary" onClick={() => void run("Generate script", async () => {
            const data = await api<{ script?: { spokenText?: string } }>(p("script/generate"), { method: "POST" });
            if (data.script?.spokenText) setSpoken(data.script.spokenText);
          }, "Script generated")} />
          <BusyButton busy={busy} label="Approve Gate 1" onClick={() => void run("Approve Gate 1", async () => {
            await api(p("approve/script"), { method: "POST" });
          }, "Gate 1 approved")} />
        </>
      }
    >
      <label className="field-label">Spoken text</label>
      <textarea
        className="textarea"
        rows={8}
        value={spoken}
        onChange={(e) => setSpoken(e.target.value)}
        placeholder="The script will appear here after generation."
      />
      <div className="row-end">
        <BusyButton busy={busy} label="Save revision" onClick={() => void run("Save revision", async () => {
          await api(p("script"), {
            method: "POST",
            body: JSON.stringify({
              script: {
                spokenText: spoken,
                treatmentTitle: detail.script?.treatmentTitle ?? "edited",
                beats: [],
                claims: [],
              },
              comment: "UI edit",
            }),
          });
        }, "Revision saved")} />
      </div>
      <p className="muted">Versions: {(detail.versions ?? []).map((v) => `v${v.version}`).join(", ") || "none"}</p>
    </SectionCard>
  );
}

function NarrationTab({ detail, busy, run, p, selectedId }: ProjectViewProps) {
  return (
    <SectionCard
      title="Narration"
      description="Measure a draft narration and approve the script's timing."
      actions={
        <BusyButton busy={busy} label="Measure narration" variant="primary" onClick={() => void run("Measure narration", async () => {
          await api(p("audition"), { method: "POST" });
        }, "Narration measured")} />
      }
    >
      {detail.narration ? (
        <>
          <ReadField label="Duration" value={`${detail.narration.durationMs ?? 0} ms`} />
          <ReadField label="Chunks" value={String(detail.narration.chunks?.length ?? 0)} />
          {detail.narration.audioPath ? (
            <audio
              className="audio"
              controls
              src={`/api/projects/${encodeURIComponent(selectedId)}/file/${detail.narration.audioPath}`}
            />
          ) : null}
        </>
      ) : (
        <p className="muted">No narration yet. Measure a draft to hear it.</p>
      )}
    </SectionCard>
  );
}

function CaptionsTab({ detail, busy, run, p }: ProjectViewProps) {
  return (
    <SectionCard
      title="Captions"
      description="Generate final narration and word-level captions. Storyboard stays locked until captions exist."
      actions={
        <BusyButton busy={busy} label="Generate narration + captions" variant="primary" onClick={() => void run("Generate narration + captions", async () => {
          await api(p("narration"), { method: "POST", body: JSON.stringify({ overrides: [] }) });
        }, "Narration + captions generated")} />
      }
    >
      {detail.captions?.words && detail.captions.words.length > 0 ? (
        <table className="table">
          <thead>
            <tr>
              <th>Word</th>
              <th>Start (ms)</th>
              <th>End (ms)</th>
            </tr>
          </thead>
          <tbody>
            {detail.captions.words.slice(0, 200).map((w, i) => (
              <tr key={`${w.text}-${i}`}>
                <td>{w.text}</td>
                <td>{w.startMs}</td>
                <td>{w.endMs}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <p className="muted">No captions yet.</p>
      )}
    </SectionCard>
  );
}

function baseName(rel?: string): string {
  if (!rel) return "";
  const parts = rel.split(/[\\/]/);
  return parts[parts.length - 1] ?? rel;
}

function assetGlyph(kind?: string): string {
  switch (kind) {
    case "video":
      return "🎞";
    case "music":
      return "🎵";
    case "sfx":
      return "🔊";
    case "font":
      return "🔤";
    case "image":
      return "🖼";
    default:
      return "📦";
  }
}

function StoryboardTab({ detail, busy, run, p }: ProjectViewProps) {
  const [templateId, setTemplateId] = useState(detail.storyboard?.templateId ?? "bold-centered-safe");
  const [license, setLicense] = useState("CC0 / user-owned");
  const [source, setSource] = useState("uploaded");
  const fileRef = useRef<HTMLInputElement | null>(null);
  const scenes = detail.storyboard?.scenes ?? [];
  const assets = detail.ledger?.assets ?? [];
  const mediaAssets = assets.filter((a) => a.kind !== "font");
  const manifestMs = detail.manifest?.output?.durationMs;

  const upload = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    if (!license.trim()) return;
    const list = Array.from(files);
    await run(
      "Upload media",
      async () => {
        for (const file of list) {
          const qs = new URLSearchParams({
            name: file.name,
            license: license.trim(),
            source: source.trim() || "uploaded",
          });
          const res = await fetch(p(`assets/upload?${qs.toString()}`), {
            method: "POST",
            headers: { "content-type": "application/octet-stream" },
            body: file,
          });
          if (!res.ok) {
            const text = await res.text();
            let message = text;
            try {
              message = String((JSON.parse(text) as { error?: string }).error ?? text);
            } catch {
              /* raw text */
            }
            throw new Error(`${file.name}: ${message}`);
          }
        }
      },
      `${list.length} asset${list.length === 1 ? "" : "s"} uploaded`,
    );
    if (fileRef.current) fileRef.current.value = "";
  };

  const assign = async (sceneId: string, assetId: string) => {
    await run(
      `Assign ${sceneId}`,
      async () => {
        await api(p("storyboard/assign"), {
          method: "POST",
          body: JSON.stringify({ sceneId, assetId }),
        });
      },
      `${sceneId} assigned`,
    );
  };

  return (
    <SectionCard
      title="Storyboard"
      description="Scene timing is derived from captions. Upload real images/video, assign one per scene, then approve Gate 2."
      actions={
        <>
          <select className="select" value={templateId} onChange={(e) => setTemplateId(e.target.value)}>
            <option value="bold-centered-safe">bold-centered-safe</option>
            <option value="type-forward">type-forward</option>
            <option value="documentary-cut">documentary-cut</option>
          </select>
          <BusyButton busy={busy} label="Generate storyboard" variant="primary" onClick={() => void run("Generate storyboard", async () => {
            await api(p("storyboard/generate"), { method: "POST", body: JSON.stringify({ templateId }) });
          }, "Storyboard generated")} />
          <BusyButton busy={busy} label="Attach fallbacks" onClick={() => void run("Attach fallbacks", async () => {
            await api(p("storyboard/assets"), { method: "POST" });
          }, "Fallbacks attached")} />
          <BusyButton busy={busy} label="Approve Gate 2" onClick={() => void run("Approve Gate 2", async () => {
            await api(p("storyboard/approve"), { method: "POST" });
          }, "Manifest compiled")} />
        </>
      }
    >
      {manifestMs ? <div className="banner banner-ok">Manifest compiled · {manifestMs} ms</div> : null}

      <div className="asset-library">
        <div className="asset-library-head">
          <div>
            <h3>Media library</h3>
            <p className="muted">Images, video, music or SFX. A license is required for every asset.</p>
          </div>
          <span className="pill tone-gray">{mediaAssets.length} assets</span>
        </div>
        <div className="asset-upload">
          <div className="field">
            <label className="field-label">License</label>
            <input className="input" value={license} onChange={(e) => setLicense(e.target.value)} placeholder="CC0, own footage, CC-BY…" />
          </div>
          <div className="field">
            <label className="field-label">Source</label>
            <input className="input" value={source} onChange={(e) => setSource(e.target.value)} placeholder="Pexels, self, client…" />
          </div>
          <div className="field field-action">
            <input
              ref={fileRef}
              type="file"
              multiple
              accept="image/*,video/*,audio/*"
              className="hidden-file"
              onChange={(e) => void upload(e.target.files)}
            />
            <button
              className="btn btn-primary"
              disabled={Boolean(busy) || !license.trim()}
              onClick={() => fileRef.current?.click()}
              title={license.trim() ? "Choose files to upload" : "Enter a license first"}
            >
              {busy === "Upload media" ? "Uploading…" : "Upload media"}
            </button>
          </div>
        </div>

        {mediaAssets.length === 0 ? (
          <p className="muted">No media yet. Upload files to build your scene visuals.</p>
        ) : (
          <ul className="asset-list">
            {mediaAssets.map((a) => (
              <li key={a.id} className="asset-item">
                <div className="asset-thumb">
                  {a.kind === "image" && a.path ? (
                    <img src={p(`file/${a.path}`)} alt={baseName(a.path)} loading="lazy" />
                  ) : (
                    <span aria-hidden="true">{assetGlyph(a.kind)}</span>
                  )}
                </div>
                <div className="asset-meta">
                  <span className="mono">{a.id}</span>
                  <span className="asset-name">{baseName(a.path)}</span>
                  <span className="muted tiny">
                    {a.kind} · {a.license}
                  </span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      {scenes.length === 0 ? (
        <p className="muted">No scenes yet. Generate a storyboard once captions are ready.</p>
      ) : (
        <div className="scene-grid">
          {scenes.map((s) => (
            <div key={s.id} className="scene-card">
              <div className="scene-head">
                <span className="mono">{s.id}</span>
                <span className="pill tone-gray">
                  {s.startMs}–{s.endMs} ms
                </span>
              </div>
              <p className="scene-overlay">{s.overlayText || "No overlay"}</p>
              <div className="scene-foot">
                <span className="muted">{s.locked ? "🔒 locked" : "unlocked"}</span>
              </div>
              <label className="field-label">Visual asset</label>
              <select
                className="select select-block"
                value={s.assetId ?? ""}
                disabled={Boolean(busy)}
                onChange={(e) => {
                  const assetId = e.target.value;
                  if (assetId) void assign(s.id, assetId);
                }}
              >
                <option value="">— select an asset —</option>
                {mediaAssets.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.id} · {a.kind} · {baseName(a.path)}
                  </option>
                ))}
              </select>
            </div>
          ))}
        </div>
      )}
    </SectionCard>
  );
}

function RenderTab({ detail, busy, p, renderer, setRenderer, startRender, job, remotion }: ProjectViewProps) {
  const remotionReady = Boolean(remotion?.available);
  const remotionImage = remotion?.image ?? "content-workflow/remotion-renderer";
  return (
    <SectionCard
      title="Render"
      description="FFmpeg is the default, deterministic renderer and QC source of truth. Remotion is an opt-in experimental visual layer."
      actions={
        <div className="segmented segmented-sm">
          <button className={"segment" + (renderer === "ffmpeg" ? " active" : "")} onClick={() => setRenderer("ffmpeg")}>
            FFmpeg
          </button>
          <button
            className={"segment" + (renderer === "remotion" ? " active" : "")}
            disabled={!remotionReady}
            title={remotionReady ? "Remotion image installed" : `Remotion image not found: ${remotionImage}`}
            onClick={() => remotionReady && setRenderer("remotion")}
          >
            Remotion
          </button>
        </div>
      }
    >
      <div className={"banner " + (remotionReady ? "banner-ok" : "banner-warn")}>
        {remotionReady ? (
          <span>
            ✓ Remotion renderer installed — <span className="mono">{remotionImage}</span>
          </span>
        ) : (
          <span>
            Remotion image not found (<span className="mono">{remotionImage}</span>). Build it to enable Remotion renders;
            FFmpeg renders still work.
          </span>
        )}
      </div>

      <div className="btn-row">
        <BusyButton busy={busy} label="Validate" onClick={() => void startRender("validate-only")} />
        <BusyButton busy={busy} label="Render preview" variant="primary" onClick={() => void startRender("preview")} />
        <BusyButton busy={busy} label="Approve preview" onClick={() => void api(p("approve/preview"), { method: "POST" }).catch(() => undefined)} />
        <BusyButton busy={busy} label="Render final" onClick={() => void startRender("final")} />
      </div>

      {detail.final?.path || detail.preview?.path ? (
        <div className="video-block">
          <div className="video-block-head">
            <strong>{detail.final?.path ? "Final video" : "Preview video"}</strong>
            <span className="muted mono">{detail.final?.path ?? detail.preview?.path}</span>
          </div>
          <video
            className="video-player"
            key={detail.final?.path ?? detail.preview?.path}
            controls
            playsInline
            preload="metadata"
            src={p(`file/${detail.final?.path ?? detail.preview?.path}`)}
          />
          {detail.final?.path && detail.preview?.path ? (
            <details className="video-alt">
              <summary>Watch the preview instead</summary>
              <video className="video-player" controls playsInline preload="metadata" src={p(`file/${detail.preview.path}`)} />
            </details>
          ) : null}
        </div>
      ) : null}

      {job ? <JobPanel job={job} /> : null}

      {detail.qc ? (
        <div className={"qc " + (detail.qc.passed ? "qc-pass" : "qc-fail")}>
          <strong>{detail.qc.passed ? "QC passed" : "QC failed"}</strong>
          {detail.qc.findings && detail.qc.findings.length > 0 ? (
            <ul className="list">
              {detail.qc.findings.map((f, i) => (
                <li key={i} className="list-item">
                  <span className={"pill tone-" + (f.severity === "error" ? "red" : "amber")}>{f.severity ?? "info"}</span>
                  <span>{f.message}</span>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}

      {detail.renderReport?.renderer ? (
        <p className="muted">
          Renderer: {detail.renderReport.renderer.id ?? "ffmpeg"}
          {detail.renderReport.renderer.renderMs ? ` · ${detail.renderReport.renderer.renderMs} ms` : ""}
        </p>
      ) : null}
    </SectionCard>
  );
}

function JobPanel({ job }: { job: NonNullable<ProjectViewProps["job"]> }) {
  const pct = Math.round((job.progress ?? 0) * 100);
  const tone = job.status === "failed" ? "red" : job.status === "succeeded" ? "green" : "blue";
  return (
    <div className="job">
      <div className="job-head">
        <span className={"pill tone-" + tone}>{job.status ?? "unknown"}</span>
        <span className="muted">{job.message ?? ""}</span>
        <span className="job-pct">{pct}%</span>
      </div>
      <div className="bar">
        <div className={"bar-fill tone-" + tone} style={{ width: pct + "%" }} />
      </div>
      {job.error ? <p className="error-text">{job.error}</p> : null}
    </div>
  );
}

function PackageTab({ detail, busy, run, p }: ProjectViewProps) {
  return (
    <SectionCard
      title="Package & delivery"
      description="Delivery is local only. Deliver is allowed after QC passes. Publishing stays manual."
      actions={
        <>
          <BusyButton busy={busy} label="Refresh package" variant="primary" onClick={() => void run("Refresh package", async () => {
            await api(p("package"), { method: "POST" });
          }, "Package refreshed")} />
          <BusyButton busy={busy} label="Deliver" onClick={() => void run("Deliver", async () => {
            await api(p("deliver"), { method: "POST" });
          }, "Project delivered")} />
          <BusyButton busy={busy} label="Open output" onClick={() => void run("Open output", async () => {
            await api(p("open-output"), { method: "POST" });
          })} />
        </>
      }
    >
      <ReadField label="Output directory" value={detail.outputDir ?? "—"} />
      {detail.inventory && detail.inventory.length > 0 ? (
        <ul className="list">
          {detail.inventory.map((item) => (
            <li key={item.path} className="list-item">
              <span className={"pill tone-" + (item.present ? "green" : "red")}>{item.present ? "present" : "missing"}</span>
              <span className="mono">{item.path}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="muted">No output inventory yet.</p>
      )}
      {detail.compliance ? <pre className="code">{detail.compliance}</pre> : null}
    </SectionCard>
  );
}

function ReadField({ label, value }: { label: string; value: string }) {
  return (
    <div className="read-field">
      <span className="read-label">{label}</span>
      <span className="read-value">{value}</span>
    </div>
  );
}
