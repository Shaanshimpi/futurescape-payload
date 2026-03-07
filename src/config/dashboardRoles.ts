/**
 * Single source of truth for dashboard role-based access.
 * Add or remove roles here to control which roles have a dashboard and which paths are allowed.
 */
export const DASHBOARD_ROLES = ['artist', 'brand', 'manager', 'admin'] as const
export type DashboardRole = (typeof DASHBOARD_ROLES)[number]

export const DASHBOARD_ROUTE_BY_ROLE: Record<DashboardRole, string> = {
  artist: '/dashboard/artist',
  brand: '/dashboard/brand',
  manager: '/dashboard/manager',
  admin: '/dashboard/admin',
}

/** Path segment under /dashboard that each role can access (must match route). */
export const DASHBOARD_SEGMENT_BY_ROLE: Record<DashboardRole, string> = {
  artist: 'artist',
  brand: 'brand',
  manager: 'manager',
  admin: 'admin',
}

export function isDashboardRole(role: string | null | undefined): role is DashboardRole {
  return role != null && DASHBOARD_ROLES.includes(role as DashboardRole)
}

export function getDashboardPathForRole(role: string | null | undefined): string {
  if (!isDashboardRole(role)) return DASHBOARD_ROUTE_BY_ROLE.artist
  return DASHBOARD_ROUTE_BY_ROLE[role]
}

/** Whether a URL segment (e.g. from /dashboard/[segment]) is a valid dashboard role segment. */
export function isAllowedDashboardSegment(segment: string | null | undefined): segment is DashboardRole {
  return segment != null && (DASHBOARD_ROLES as readonly string[]).includes(segment)
}

/** Whether the user's role is allowed to access the given dashboard segment. */
export function isRoleAllowedAccessToSegment(
  userRole: string | null | undefined,
  segment: string | null | undefined,
): boolean {
  if (!isDashboardRole(userRole) || !isAllowedDashboardSegment(segment)) return false
  return DASHBOARD_SEGMENT_BY_ROLE[userRole] === segment
}

