import { madhhabFromAsrMethod, parseMadhhab } from '../lib/madhhab.ts';

export function migrateSettings(
  state: Record<string, unknown>,
  previousVersion: string,
): Record<string, unknown> {
  return {
    ...state,
    activeDays: state.activeDays ?? [],
    reviewRequestedAt: state.reviewRequestedAt ?? (state.reviewRequested ? Date.now() : null),
    reviewRequestedVersion: state.reviewRequestedVersion ?? null,
    analyticsEnabled: state.analyticsEnabled ?? true,
    lastSeenWhatsNew: state.lastSeenWhatsNew ?? previousVersion,
    seenSurveys: state.seenSurveys ?? [],
    supportTicketId: state.supportTicketId ?? null,
    supportSessionId: state.supportSessionId ?? null,
    madhhab:
      state.madhhab === undefined
        ? madhhabFromAsrMethod(state.asrMethod)
        : parseMadhhab(state.madhhab),
  };
}
