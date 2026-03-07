import { getPayload } from 'payload'
import config from '@payload-config'
import { headers } from 'next/headers'
import { NextResponse } from 'next/server'

/**
 * GET /api/futurescape/my-threads
 * Returns threads where the current user is a participant.
 *
 * Phase 6 audit: overrideAccess: true is required here because Threads read access
 * is participant-based and Payload's constraint for "user in participants" (hasMany)
 * is not reliably expressible in the where clause; we therefore fetch and filter
 * in code. Only threads where the authenticated user is a participant are returned.
 * Do not use overrideAccess for user-provided data mutations.
 */
export async function GET(): Promise<Response> {
  try {
    const payload = await getPayload({ config })
    const requestHeaders = await headers()
    const { user } = await payload.auth({ headers: requestHeaders })

    if (!user?.id) {
      return NextResponse.json({ docs: [], totalDocs: 0, limit: 50, totalPages: 0, page: 1, pagingCounter: 0, hasPrevPage: false, hasNextPage: false, prevPage: null, nextPage: null }, { status: 200 })
    }

    const result = await payload.find({
      collection: 'threads',
      limit: 100,
      depth: 1,
      overrideAccess: true,
    })

    const userId = user.id
    const filtered = result.docs.filter((doc) => {
      const participants = (doc.participants ?? []) as Array<{ id?: number | string } | number | string>
      return participants.some((p) => String(typeof p === 'object' && p?.id != null ? p.id : p) === String(userId))
    })

    return NextResponse.json({
      ...result,
      docs: filtered,
      totalDocs: filtered.length,
      totalPages: Math.ceil(filtered.length / (result.limit || 50)) || 1,
    })
  } catch {
    return NextResponse.json({ error: 'Failed to load threads' }, { status: 500 })
  }
}
