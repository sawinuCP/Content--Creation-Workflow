export interface Claim {
  id: string;
  text: string;
  kind: string;
  numbers: number[];
  sources: Array<{
    sourceId: string;
    title: string;
    publisher: string;
    excerpt: string;
    untrusted: boolean;
  }>;
  status: string;
  risk: string;
  usedInScript: boolean;
  notes: string;
}

export interface Ledger {
  schemaVersion: string;
  episodeId: string;
  title: string;
  fixture: boolean;
  createdAt: string;
  claims: Claim[];
}

export interface Options {
  episodeDir: string;
}

/** Escape HTML special characters. */
function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

/** Render a single claim as HTML. Every value that came from the ledger goes through escapeHtml. */
function claimHtml(claim: Claim): string {
  const numbersDisplay = claim.numbers.map((n) => escapeHtml(String(n))).join(", ");
  const sourceElements = claim.sources
    .map((src) => {
      const head = `<strong>${escapeHtml(src.title)}</strong> — ${escapeHtml(src.publisher)}${src.untrusted ? " <em>(untrusted source)</em>" : ""}`;
      const link = src.excerpt.startsWith("https://")
        ? `<a href="${escapeHtml(src.excerpt)}" rel="noopener">${escapeHtml(src.excerpt)}</a>`
        : escapeHtml(src.excerpt);
      return `<li>${head}<br>${link}</li>`;
    })
    .join("\n");

  return `<div class="claim" id="claim-${escapeHtml(claim.id)}">
    <h2>${escapeHtml(claim.id)}</h2>
    <p>${escapeHtml(claim.text)}</p>
    <p><strong>Numbers:</strong> ${numbersDisplay}</p>
    <ul>${sourceElements}</ul>
    <p><strong>Status:</strong> ${escapeHtml(claim.status)} &nbsp; <strong>Risk:</strong> ${escapeHtml(claim.risk)} &nbsp; <strong>Used in script:</strong> ${claim.usedInScript ? "yes" : "no"}</p>
    ${claim.notes ? `<p><em>${escapeHtml(claim.notes)}</em></p>` : ""}
  </div>`;
}

/** Build the full HTML string for a ledger's claims review page. */
export function claimsPageHtml(ledger: Ledger, _opts: Options): string {
  const banner = ledger.fixture
    ? `<div style="background:#b22;color:#fff;padding:12px;font-weight:bold">
        FIXTURE: DO NOT PUBLISH
      </div>`
    : "";

  const claimsSections = ledger.claims.map(claimHtml).join("\n");

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <title>${escapeHtml(ledger.title)} claims review</title>
  <style>
    body {font-family: sans-serif; background: #222; color: #eee; margin: 0; padding: 20px;}
    .claim {margin-bottom: 24px; border-bottom: 1px solid #444; padding-bottom: 24px;}
    h2 {margin: 0 0 8px 0; font-size: 1.2em;}
    li {margin: 4px 0;}
  </style>
</head>
<body>
${banner}
<h1>${escapeHtml(ledger.title)} claims review</h1>

${claimsSections}
</body>
</html>`;
}