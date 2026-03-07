/**
 * Default access-matrix entries. Used to seed the global on first deploy / Payload init
 * and by the seed script. Ensures the matrix is populated anytime, anywhere.
 */
export type AccessMatrixEntry = {
  role: string
  resource: string
  action: string
  scope: string
  enabled: boolean
}

export const DEFAULT_ACCESS_MATRIX_ENTRIES: AccessMatrixEntry[] = [
  // Artist: own artworks
  { role: 'artist', resource: 'artworks', action: 'read', scope: 'own', enabled: true },
  { role: 'artist', resource: 'artworks', action: 'create', scope: 'own', enabled: true },
  { role: 'artist', resource: 'artworks', action: 'update', scope: 'own', enabled: true },
  { role: 'artist', resource: 'artworks', action: 'delete', scope: 'own', enabled: true },
  // Artist: own profile
  { role: 'artist', resource: 'artistProfiles', action: 'read', scope: 'own', enabled: true },
  { role: 'artist', resource: 'artistProfiles', action: 'create', scope: 'own', enabled: true },
  { role: 'artist', resource: 'artistProfiles', action: 'update', scope: 'own', enabled: true },
  // Artist: collaborations/threads/messages as participant
  { role: 'artist', resource: 'collaborations', action: 'read', scope: 'participant', enabled: true },
  { role: 'artist', resource: 'threads', action: 'read', scope: 'participant', enabled: true },
  { role: 'artist', resource: 'threads', action: 'create', scope: 'participant', enabled: true },
  { role: 'artist', resource: 'messages', action: 'read', scope: 'participant', enabled: true },
  { role: 'artist', resource: 'messages', action: 'create', scope: 'participant', enabled: true },
  // Brand: discovery
  { role: 'brand', resource: 'artworks', action: 'read', scope: 'all', enabled: true },
  { role: 'brand', resource: 'artistProfiles', action: 'read', scope: 'all', enabled: true },
  { role: 'brand', resource: 'collaborations', action: 'read', scope: 'own', enabled: true },
  { role: 'brand', resource: 'collaborations', action: 'create', scope: 'own', enabled: true },
  { role: 'brand', resource: 'collaborations', action: 'update', scope: 'own', enabled: true },
  { role: 'brand', resource: 'threads', action: 'read', scope: 'participant', enabled: true },
  { role: 'brand', resource: 'threads', action: 'create', scope: 'participant', enabled: true },
  { role: 'brand', resource: 'messages', action: 'read', scope: 'participant', enabled: true },
  { role: 'brand', resource: 'messages', action: 'create', scope: 'participant', enabled: true },
  // Manager
  { role: 'manager', resource: 'artworks', action: 'read', scope: 'all', enabled: true },
  { role: 'manager', resource: 'artworks', action: 'update', scope: 'all', enabled: true },
  { role: 'manager', resource: 'artworks', action: 'approve', scope: 'all', enabled: true },
  { role: 'manager', resource: 'artistProfiles', action: 'read', scope: 'all', enabled: true },
  { role: 'manager', resource: 'collaborations', action: 'read', scope: 'all', enabled: true },
  { role: 'manager', resource: 'threads', action: 'read', scope: 'all', enabled: true },
  { role: 'manager', resource: 'messages', action: 'read', scope: 'all', enabled: true },
  { role: 'manager', resource: 'users', action: 'read', scope: 'all', enabled: true },
  { role: 'manager', resource: 'moderation', action: 'moderate', scope: 'all', enabled: true },
  { role: 'manager', resource: 'accessMatrix', action: 'read', scope: 'all', enabled: true },
  { role: 'manager', resource: 'accessMatrix', action: 'update', scope: 'all', enabled: true },
  // Admin
  { role: 'admin', resource: 'artworks', action: 'read', scope: 'all', enabled: true },
  { role: 'admin', resource: 'artworks', action: 'create', scope: 'all', enabled: true },
  { role: 'admin', resource: 'artworks', action: 'update', scope: 'all', enabled: true },
  { role: 'admin', resource: 'artworks', action: 'delete', scope: 'all', enabled: true },
  { role: 'admin', resource: 'artworks', action: 'approve', scope: 'all', enabled: true },
  { role: 'admin', resource: 'artistProfiles', action: 'read', scope: 'all', enabled: true },
  { role: 'admin', resource: 'artistProfiles', action: 'update', scope: 'all', enabled: true },
  { role: 'admin', resource: 'collaborations', action: 'read', scope: 'all', enabled: true },
  { role: 'admin', resource: 'collaborations', action: 'update', scope: 'all', enabled: true },
  { role: 'admin', resource: 'threads', action: 'read', scope: 'all', enabled: true },
  { role: 'admin', resource: 'messages', action: 'read', scope: 'all', enabled: true },
  { role: 'admin', resource: 'users', action: 'read', scope: 'all', enabled: true },
  { role: 'admin', resource: 'users', action: 'create', scope: 'all', enabled: true },
  { role: 'admin', resource: 'users', action: 'update', scope: 'all', enabled: true },
  { role: 'admin', resource: 'users', action: 'delete', scope: 'all', enabled: true },
  { role: 'admin', resource: 'users', action: 'export', scope: 'all', enabled: true },
  { role: 'admin', resource: 'moderation', action: 'moderate', scope: 'all', enabled: true },
  { role: 'admin', resource: 'accessMatrix', action: 'read', scope: 'all', enabled: true },
  { role: 'admin', resource: 'accessMatrix', action: 'update', scope: 'all', enabled: true },
  { role: 'admin', resource: 'analytics', action: 'read', scope: 'all', enabled: true },
  { role: 'admin', resource: 'analytics', action: 'export', scope: 'all', enabled: true },
]
