/**
 * @vitest-environment node
 * Phase 3: Brand create collaboration; artist accept; admin approve artwork.
 */
import { getPayload, Payload } from 'payload'
import config from '@/payload.config'
import { describe, it, beforeAll, expect } from 'vitest'
import { seedFuturescapeFoundation } from '@/scripts/seed-futurescape'

let payload: Payload

describe('Phase 3: Brand + Admin + Collaborations', () => {
  beforeAll(async () => {
    const payloadConfig = await config
    payload = await getPayload({ config: payloadConfig })
    await seedFuturescapeFoundation()
  }, 60000)

  it('brand can create collaboration', async () => {
    const users = await payload.find({
      collection: 'users',
      where: {
        or: [
          { role: { equals: 'brand' } },
          { role: { equals: 'artist' } },
        ],
      },
      limit: 2,
    })
    const brand = users.docs.find((u) => u.role === 'brand')
    const artist = users.docs.find((u) => u.role === 'artist')
    expect(brand?.id).toBeDefined()
    expect(artist?.id).toBeDefined()

    const created = await payload.create({
      collection: 'collaborations',
      data: {
        brand: brand!.id,
        artist: artist!.id,
        title: 'Phase 3 Test Collaboration',
        status: 'submitted',
      },
    } as any)
    expect(created.id).toBeDefined()
    expect((created as { status?: string }).status).toBe('submitted')
  })

  it('artist can accept collaboration', async () => {
    const collabs = await payload.find({
      collection: 'collaborations',
      where: { status: { equals: 'submitted' } },
      limit: 1,
    })
    expect(collabs.docs.length).toBeGreaterThanOrEqual(1)
    const doc = collabs.docs[0]
    const updated = await payload.update({
      collection: 'collaborations',
      id: doc.id,
      data: { status: 'accepted' },
    })
    expect(updated.status).toBe('accepted')
  })

  it('admin can approve pending artwork', async () => {
    const artworks = await payload.find({
      collection: 'artworks',
      where: { status: { equals: 'approved' } },
      limit: 1,
    })
    expect(artworks.docs.length).toBeGreaterThanOrEqual(1)
    const artwork = artworks.docs[0]
    await payload.update({
      collection: 'artworks',
      id: artwork.id,
      data: { status: 'pending' },
    })
    const approved = await payload.update({
      collection: 'artworks',
      id: artwork.id,
      data: { status: 'approved' },
    })
    expect(approved.status).toBe('approved')
  })
})
