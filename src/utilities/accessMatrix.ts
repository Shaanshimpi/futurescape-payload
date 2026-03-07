/**
 * Access matrix helpers: read global entries and check permissions.
 * Used in collection hooks (server) and can be mirrored on frontend via fetchAccessMatrix + canFromEntries.
 */

export type MatrixEntry = {
  role: string
  resource: string
  action: string
  scope: string
  enabled: boolean
}

export function can(
  entries: MatrixEntry[],
  role: string,
  resource: string,
  action: string,
): boolean {
  const entry = entries.find(
    (e) => e.role === role && e.resource === resource && e.action === action,
  )
  return Boolean(entry?.enabled)
}

export function getPermissionsForRole(
  entries: MatrixEntry[],
  role: string,
): Array<{ resource: string; action: string; scope: string }> {
  return entries
    .filter((e) => e.role === role && e.enabled)
    .map((e) => ({ resource: e.resource, action: e.action, scope: e.scope }))
}

/** Server-only: load access matrix entries from Payload global (use in hooks with req.payload). */
export async function getAccessMatrixEntries(req: {
  payload?: { findGlobal: (args: { slug: string }) => Promise<{ entries?: MatrixEntry[] }> }
}): Promise<MatrixEntry[]> {
  if (!req.payload) return []
  try {
    const doc = await req.payload.findGlobal({ slug: 'access-matrix' })
    const entries = (doc as { entries?: MatrixEntry[] })?.entries ?? []
    return Array.isArray(entries) ? entries : []
  } catch {
    return []
  }
}
