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

/** Render a single claim as HTML. */
function claimHtml(claim: Claim): string {
  const numbersDisplay = claim.numbers.map((n) => `${n}`).join(", ");
  const sourceElements = claim.sources.map(
    (src) => {
      const safeTitle = escapeHtml(src.title);
      const safePublisher = escapeHtml(src.publisher);
      const safeExcerpt = escapeHtml(src.excerpt);
      if (src.excerpt.startsWith("https://")) {
        return `<li><strong>${safeTitle}</strong> — ${safePublisher}<br>
          <a href="${src.excerpt}" rel="noopener">${src.excerpt}</a><br>
          ${safeExcerpt}</li>`;
      }
      return `<li><strong>${safeTitle}</strong> — ${safePublisher}<br>
        ${src.excerpt}</li>`;
    }
  ).join("\n");

  return `<div class="claim" id="claim-${claim.id}">
    <h2>${escapeHtml(claim.id)}</h2>
    <p>${escapeHtml(claim.text)}</p>
    <p><strong>Numbers:</strong> ${numbersDisplay}</p>
    <ul>${sourceElements}</ul>
    <p><strong>Status:</strong> ${escapeHtml(claim.status)}</p>
    <p><strong>Risk:</strong> ${escapeHtml(claim.risk)}</p>
  </div>`;
}

/** Build the full HTML string for a ledger's claims review page. */
export function claimsPageHtml(ledger: Ledger, opts: Options): string {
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