/**
 * API helpers for Phase 2: map Payload responses to UI shapes.
 * Use with mock fallback: show API data only when response succeeds; otherwise keep mock.
 */

const getApiBase = () => (typeof window !== 'undefined' ? '' : process.env.NEXT_PUBLIC_SERVER_URL || '')

function getMediaUrl(media: { url?: string | null; sizes?: Record<string, { url?: string | null }> } | number | null): string {
  if (!media || typeof media === 'number') return ''
  if (media.url) return media.url
  const m = media as { url?: string; sizes?: { medium?: { url?: string }; large?: { url?: string } } }
  return m.sizes?.medium?.url || m.sizes?.large?.url || ''
}

function getRelationName(rel: { name?: string | null } | number | null): string {
  if (!rel || typeof rel === 'number') return ''
  return (rel as { name?: string }).name || ''
}

function getCategoryTitle(cat: { title?: string | null } | number | null): string {
  if (!cat || typeof cat === 'number') return ''
  return (cat as { title?: string }).title || ''
}

const AI_TOOL_LABELS: Record<string, string> = {
  midjourney: 'Midjourney',
  dalle: 'DALL-E',
  'stable-diffusion': 'Stable Diffusion',
  other: 'Other',
}

export async function fetchApprovedArtworks(params?: { category?: string; limit?: number }): Promise<{
  ok: boolean
  items: Array<{
    id: string
    title: string
    artist: string
    category: string
    image: string
    model: string
    prompt: string
    size: string
  }>
}> {
  try {
    const search = new URLSearchParams()
    search.set('where[status][equals]', 'approved')
    search.set('where[visibility][equals]', 'public')
    search.set('limit', String(params?.limit ?? 50))
    search.set('depth', '1')
    if (params?.category) search.set('where[category][equals]', params.category)
    const res = await fetch(`${getApiBase()}/api/artworks?${search.toString()}`, { credentials: 'include' })
    const data = await res.json().catch(() => ({}))
    if (!res.ok) return { ok: false, items: [] }
    const docs = data.docs || []
    const items = docs.map((doc: Record<string, unknown>) => {
      const image = doc.image as Record<string, unknown> | number
      const artist = doc.artist as Record<string, unknown> | number
      const category = doc.category as Record<string, unknown> | number
      return {
        id: String(doc.id),
        title: (doc.title as string) || '',
        artist: getRelationName(artist as { name?: string } | number),
        category: getCategoryTitle(category as { title?: string } | number),
        image: getMediaUrl(image as { url?: string; sizes?: Record<string, { url?: string }> }),
        model: AI_TOOL_LABELS[(doc.aiTool as string) || ''] || (doc.aiTool as string) || '—',
        prompt: (doc.description as string) || '',
        size: 'standard' as string,
      }
    })
    return { ok: true, items }
  } catch {
    return { ok: false, items: [] }
  }
}

export async function fetchArtistProfiles(): Promise<{
  ok: boolean
  items: Array<{
    id: string
    userId: string
    name: string
    role: string
    location: string
    artifacts: number
    specialty: string
    topWork: string
    avatar: string
  }>
}> {
  try {
    const res = await fetch(`${getApiBase()}/api/artist-profiles?limit=50&depth=1`, { credentials: 'include' })
    const data = await res.json().catch(() => ({}))
    if (!res.ok) return { ok: false, items: [] }
    const docs = data.docs || []
    const items = docs.map((doc: Record<string, unknown>) => {
      const user = doc.user as Record<string, unknown> | number
      const userId = typeof user === 'object' && user?.id != null ? String(user.id) : ''
      const name = typeof user === 'object' && user?.name != null ? String(user.name) : '—'
      const avatar = doc.avatar as Record<string, unknown> | number
      return {
        id: String(doc.id),
        userId,
        name,
        role: 'Neural Architect',
        location: (doc.location as string) || '—',
        artifacts: 0,
        specialty: (doc.title as string) || '—',
        topWork: getMediaUrl(avatar as { url?: string; sizes?: Record<string, { url?: string }> }) || '',
        avatar: getMediaUrl(avatar as { url?: string; sizes?: Record<string, { url?: string }> }) || '',
      }
    })
    return { ok: true, items }
  } catch {
    return { ok: false, items: [] }
  }
}

export async function fetchArtistProfileBySlugOrId(slugOrId: string): Promise<{
  ok: boolean
  profile: null | {
    id: string
    userId: string
    name: string
    handle: string
    role: string
    specialty: string
    bio: string
    location: string
    avatar: string
    verified: boolean
    stats: { projects: number; avgRating: number; responseTime: string; generated: string }
    stack: string[]
    collection: Array<{ id: string; url: string; title: string; model: string; seed: string; promptPreview: string }>
  }
}> {
  try {
    const isId = /^\d+$/.test(slugOrId)
    const url = isId
      ? `${getApiBase()}/api/artist-profiles/${slugOrId}?depth=1`
      : `${getApiBase()}/api/artist-profiles?where[slug][equals]=${encodeURIComponent(slugOrId)}&depth=1`
    const res = await fetch(url, { credentials: 'include' })
    const data = await res.json().catch(() => ({}))
    if (!res.ok) return { ok: false, profile: null }
    const doc = data.docs?.[0] ?? data
    if (!doc) return { ok: false, profile: null }
    const user = doc.user as Record<string, unknown> | number
    const userId = typeof user === 'object' && user?.id != null ? user.id : user
    const name = typeof user === 'object' && user?.name != null ? String(user.name) : '—'
    const slug = (doc.slug as string) || ''
    let avatarUrl = getMediaUrl(doc.avatar as { url?: string; sizes?: Record<string, { url?: string }> } | number)
    if (!avatarUrl && doc.avatar && typeof doc.avatar === 'number') {
      try {
        const mediaRes = await fetch(`${getApiBase()}/api/media/${doc.avatar}`, { credentials: 'include' })
        const mediaData = await mediaRes.json().catch(() => ({}))
        const mediaDoc = mediaData?.doc ?? mediaData
        avatarUrl = mediaDoc?.url ?? (mediaDoc?.sizes as Record<string, { url?: string }>)?.['medium']?.url ?? (mediaDoc?.sizes as Record<string, { url?: string }>)?.['large']?.url ?? ''
      } catch {
        avatarUrl = ''
      }
    }
    let collection: Array<{ id: string; url: string; title: string; model: string; seed: string; promptPreview: string }> = []
    if (userId) {
      const awRes = await fetch(
        `${getApiBase()}/api/artworks?where[artist][equals]=${userId}&where[status][equals]=approved&limit=20&depth=1`,
        { credentials: 'include' },
      )
      const awData = await awRes.json().catch(() => ({}))
      const docs = awData.docs || []
      collection = docs.map((a: Record<string, unknown>) => ({
        id: String(a.id),
        url: getMediaUrl(a.image as { url?: string } | number),
        title: (a.title as string) || '',
        model: AI_TOOL_LABELS[(a.aiTool as string) || ''] || (a.aiTool as string) || '—',
        seed: '—',
        promptPreview: ((a.description as string) || '').slice(0, 80) + '...',
      }))
    }
    const profile = {
      id: String(doc.id),
      userId: userId ? String(userId) : '',
      name,
      handle: slug ? `@${slug}` : '—',
      role: 'Neural Architect',
      specialty: (doc.title as string) || '—',
      bio: (doc.bio as string) || '',
      location: (doc.location as string) || '—',
      avatar: avatarUrl,
      verified: Boolean(doc.verified),
      stats: {
        projects: 0,
        avgRating: 4.9,
        responseTime: '< 2hrs',
        generated: '—',
      },
      stack: Array.isArray(doc.skills) ? doc.skills.map((s: { name?: string }) => s?.name).filter(Boolean) : [],
      collection,
    }
    return { ok: true, profile }
  } catch {
    return { ok: false, profile: null }
  }
}

// --- Phase 3: Dashboard API (authenticated, reuse getApiBase) ---

async function apiFetch(
  path: string,
  opts: { method?: string; body?: Record<string, unknown> } = {},
): Promise<{ ok: boolean; data?: Record<string, unknown>; doc?: Record<string, unknown> }> {
  try {
    const res = await fetch(`${getApiBase()}${path}`, {
      method: opts.method || 'GET',
      headers: opts.body ? { 'Content-Type': 'application/json' } : undefined,
      body: opts.body ? JSON.stringify(opts.body) : undefined,
      credentials: 'include',
    })
    const data = await res.json().catch(() => ({}))
    return { ok: res.ok, data, doc: data.doc ?? data.docs?.[0] ?? data }
  } catch {
    return { ok: false }
  }
}

/** Artist: get my profile by user id */
export async function fetchMyArtistProfile(userId: string | number): Promise<{
  ok: boolean
  profile: null | Record<string, unknown>
}> {
  const { ok, data } = await apiFetch(
    `/api/artist-profiles?where[user][equals]=${userId}&depth=1`,
  )
  const docs = ((data as any)?.docs as Record<string, unknown>[]) || []
  if (!ok || !docs.length) return { ok: !!ok, profile: null }
  return { ok: true, profile: docs[0] as Record<string, unknown> }
}

/** Artist: create my profile */
export async function createArtistProfile(body: Record<string, unknown>): Promise<{
  ok: boolean
  doc?: Record<string, unknown>
}> {
  const { ok, doc } = await apiFetch('/api/artist-profiles', {
    method: 'POST',
    body: body as Record<string, unknown>,
  })
  return { ok, doc }
}

/** Artist: update my profile */
export async function updateArtistProfile(
  profileId: string | number,
  body: Record<string, unknown>,
): Promise<{ ok: boolean }> {
  const { ok } = await apiFetch(`/api/artist-profiles/${profileId}`, {
    method: 'PATCH',
    body: body as Record<string, unknown>,
  })
  return { ok }
}

/** Artist: list my artworks */
export async function fetchMyArtworks(userId: string | number): Promise<{
  ok: boolean
  docs: Record<string, unknown>[]
}> {
  const { ok, data } = await apiFetch(
    `/api/artworks?where[artist][equals]=${userId}&limit=50&depth=1`,
  )
  const docs = (data?.docs as Record<string, unknown>[]) || []
  return { ok: !!ok, docs }
}

/** Artist: fetch one of my artworks by id */
export async function fetchArtworkById(id: string | number): Promise<{
  ok: boolean
  doc: null | Record<string, unknown>
}> {
  const { ok, doc } = await apiFetch(`/api/artworks/${id}?depth=1`)
  return { ok: !!ok, doc: (doc as Record<string, unknown>) ?? null }
}

/** Artist/Brand: create artwork (artist id must be current user) */
export async function createArtwork(body: Record<string, unknown>): Promise<{
  ok: boolean
  doc?: Record<string, unknown>
}> {
  const { ok, doc } = await apiFetch('/api/artworks', {
    method: 'POST',
    body: body as Record<string, unknown>,
  })
  return { ok, doc }
}

/** Artist: update artwork */
export async function updateArtwork(
  id: string | number,
  body: Record<string, unknown>,
): Promise<{ ok: boolean }> {
  const { ok } = await apiFetch(`/api/artworks/${id}`, {
    method: 'PATCH',
    body: body as Record<string, unknown>,
  })
  return { ok }
}

/** Artist: delete artwork (owner or admin) */
export async function deleteArtwork(id: string | number): Promise<{ ok: boolean }> {
  const { ok } = await apiFetch(`/api/artworks/${id}`, { method: 'DELETE' })
  return { ok: !!ok }
}

/** Artist: list collaborations where I am the artist */
export async function fetchCollaborationsAsArtist(userId: string | number): Promise<{
  ok: boolean
  docs: Record<string, unknown>[]
}> {
  const { ok, data } = await apiFetch(
    `/api/collaborations?where[artist][equals]=${userId}&limit=50&depth=1`,
  )
  const docs = (data?.docs as Record<string, unknown>[]) || []
  return { ok: !!ok, docs }
}

/** Brand: list my collaborations */
export async function fetchCollaborationsAsBrand(userId: string | number): Promise<{
  ok: boolean
  docs: Record<string, unknown>[]
}> {
  const { ok, data } = await apiFetch(
    `/api/collaborations?where[brand][equals]=${userId}&limit=50&depth=1`,
  )
  const docs = (data?.docs as Record<string, unknown>[]) || []
  return { ok: !!ok, docs }
}

/** Brand: create collaboration */
export async function createCollaboration(body: Record<string, unknown>): Promise<{
  ok: boolean
  doc?: Record<string, unknown>
}> {
  const { ok, doc } = await apiFetch('/api/collaborations', {
    method: 'POST',
    body: body as Record<string, unknown>,
  })
  return { ok, doc }
}

/** Artist/Brand: update collaboration (e.g. status: accepted | cancelled) */
export async function updateCollaboration(
  id: string | number,
  body: Record<string, unknown>,
): Promise<{ ok: boolean }> {
  const { ok } = await apiFetch(`/api/collaborations/${id}`, {
    method: 'PATCH',
    body: body as Record<string, unknown>,
  })
  return { ok }
}

/** Admin: list artworks with status pending */
export async function fetchPendingArtworks(): Promise<{
  ok: boolean
  docs: Record<string, unknown>[]
}> {
  const { ok, data } = await apiFetch(
    `/api/artworks?where[status][equals]=pending&limit=50&depth=1`,
  )
  const docs = (data?.docs as Record<string, unknown>[]) || []
  return { ok: !!ok, docs }
}

/** Admin: approve or reject artwork */
export async function updateArtworkStatus(
  id: string | number,
  payload: { status: 'approved' | 'rejected'; rejectionReason?: string },
): Promise<{ ok: boolean }> {
  return updateArtwork(id, payload)
}

/** Admin: list users (filter by role optional) */
export async function fetchUsers(params?: { role?: string }): Promise<{
  ok: boolean
  docs: Record<string, unknown>[]
}> {
  const q = params?.role ? `?where[role][equals]=${params.role}&limit=100` : '?limit=100'
  const { ok, data } = await apiFetch(`/api/users${q}`)
  const docs = (data?.docs as Record<string, unknown>[]) || []
  return { ok: !!ok, docs }
}

/** User: update my account details (self) */
export async function updateUserById(
  id: string | number,
  body: Record<string, unknown>,
): Promise<{ ok: boolean; doc?: Record<string, unknown> }> {
  const { ok, doc } = await apiFetch(`/api/users/${id}`, {
    method: 'PATCH',
    body: body as Record<string, unknown>,
  })
  return { ok: !!ok, doc }
}

/** Admin: list all collaborations */
export async function fetchCollaborationsAdmin(params?: { status?: string }): Promise<{
  ok: boolean
  docs: Record<string, unknown>[]
}> {
  const q = params?.status
    ? `?where[status][equals]=${params.status}&limit=50`
    : '?limit=50'
  const { ok, data } = await apiFetch(`/api/collaborations${q}`)
  const docs = (data?.docs as Record<string, unknown>[]) || []
  return { ok: !!ok, docs }
}

/** Manager/Admin: get access matrix global (single doc with entries array) */
export async function fetchAccessMatrix(): Promise<{
  ok: boolean
  doc: { entries?: Array<{ role: string; resource: string; action: string; scope: string; enabled: boolean }> } | null
}> {
  const { ok, doc } = await apiFetch('/api/globals/access-matrix')
  return { ok: !!ok, doc: (doc as { entries?: Array<{ role: string; resource: string; action: string; scope: string; enabled: boolean }> }) ?? null }
}

/** Manager/Admin: update access matrix global (POST full doc with entries array) */
export async function updateAccessMatrixGlobal(body: {
  entries: Array<{ role: string; resource: string; action: string; scope: string; enabled: boolean }>
}): Promise<{ ok: boolean }> {
  const { ok } = await apiFetch('/api/globals/access-matrix', {
    method: 'POST',
    body: body as Record<string, unknown>,
  })
  return { ok: !!ok }
}

/** Client-side: check if (role, resource, action) is enabled in matrix entries (Phase 5). */
export function canFromEntries(
  entries: Array<{ role: string; resource: string; action: string; enabled?: boolean }>,
  role: string,
  resource: string,
  action: string,
): boolean {
  const entry = entries.find(
    (e) => e.role === role && e.resource === resource && e.action === action,
  )
  return Boolean(entry?.enabled)
}

// --- Phase 4: Messaging (threads + messages) ---

/** Threads: list threads where current user is a participant (uses custom endpoint to avoid hasMany query issues) */
export async function fetchThreadsForUser(_userId: string | number): Promise<{
  ok: boolean
  docs: Record<string, unknown>[]
}> {
  const { ok, data } = await apiFetch(`/api/futurescape/my-threads`)
  const docs = (data?.docs as Record<string, unknown>[]) || []
  return { ok: !!ok, docs }
}

/** Messages: list messages for a thread, newest first */
export async function fetchMessagesForThread(threadId: string | number): Promise<{
  ok: boolean
  docs: Record<string, unknown>[]
}> {
  const { ok, data } = await apiFetch(
    `/api/messages?where[thread][equals]=${threadId}&sort=-createdAt&limit=50&depth=1`,
  )
  const docs = (data?.docs as Record<string, unknown>[]) || []
  return { ok: !!ok, docs }
}

/** Messages: send a new message in a thread */
export async function createMessage(body: Record<string, unknown>): Promise<{
  ok: boolean
  doc?: Record<string, unknown>
}> {
  const { ok, doc } = await apiFetch('/api/messages', {
    method: 'POST',
    body: body as Record<string, unknown>,
  })
  return { ok, doc }
}
