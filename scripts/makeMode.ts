/** Keep mock packages separate from approved, creator-directed episodes. */
export interface MakeMode {
  fixture: boolean;
  requireClaimApproval: boolean;
  requirePreviewApproval: boolean;
  dryRun: boolean;
}

export function resolveMakeMode(opts: {
  dry: boolean;
  idea: boolean;
  episodeProvided: boolean;
  scriptFixture: boolean;
  claimFlag: boolean;
  previewFlag: boolean;
}): MakeMode {
  if (!opts.dry && !opts.episodeProvided) {
    throw new Error("No live idea-to-script model route is connected. Supply --episode <dir> for an approved real episode, or use --dry for a mock fixture.");
  }
  if (opts.idea && !opts.dry) throw new Error("--idea is a mock fixture path; add --dry.");
  if (opts.scriptFixture && !opts.dry) throw new Error("Fixture episodes require --dry and remain do-not-publish.");
  if (!opts.scriptFixture && opts.dry) throw new Error("A real episode cannot use --dry; run with --episode <dir> and approval files.");
  return {
    fixture: opts.scriptFixture,
    dryRun: opts.dry,
    requireClaimApproval: !opts.scriptFixture || opts.claimFlag,
    requirePreviewApproval: !opts.scriptFixture || opts.previewFlag,
  };
}
