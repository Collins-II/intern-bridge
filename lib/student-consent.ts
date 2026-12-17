export type ConsentEvent = { granted: boolean; at?: string };

export function consentTimestamp(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const parts = /^(\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d)(?:\.(\d{1,3}))?Z$/.exec(value);
  if (!parts) return null;
  const at = `${parts[1]}.${(parts[2] ?? "").padEnd(3, "0")}Z`;
  const time = Date.parse(at);
  return Number.isFinite(time) && time <= Date.now() && new Date(time).toISOString() === at ? at : null;
}

export function parseConsent(b: Record<string, unknown>): ConsentEvent | undefined | string {
  if (b.consent === undefined && b.consentUpdatedAt === undefined) return undefined;
  if (typeof b.consent !== "boolean") return "consent must be a boolean";
  if (b.consentUpdatedAt === undefined) return { granted: b.consent };
  const at = consentTimestamp(b.consentUpdatedAt);
  return at ? { granted: b.consent, at } : "consentUpdatedAt must be a non-future UTC ISO timestamp";
}

export function consentTransition(
  current: { consent_updated_at?: string | null; withdrawn_at?: string | null } | null,
  event: ConsentEvent | undefined,
  now: string,
) {
  const withdrawnAt = current?.withdrawn_at;
  const previous = current?.consent_updated_at ?? null;
  if (event?.granted === false) {
    const at = event.at ?? withdrawnAt ?? now;
    if (previous && at < previous) return { error: "Consent event predates the last consent update" } as const;
    return { consentAt: at, withdrawnAt: at } as const;
  }
  if (withdrawnAt && (!event?.at || event.at <= withdrawnAt))
    return { error: "Sharing has been withdrawn; a newer explicit consent event is required" } as const;
  if (event?.at && previous && event.at < previous)
    return { error: "Consent event predates the last consent update" } as const;
  return { consentAt: event?.at ?? previous ?? (event ? now : null), withdrawnAt: null } as const;
}
