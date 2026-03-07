/**
 * @vitest-environment node
 * Phase 2: Gallery, Artists, Artist Profile – public API and artist artwork create.
 */
import { getPayload, Payload } from 'payload'
import config from '@/payload.config'
import { describe, it, beforeAll, expect } from 'vitest'
import { seedFuturescapeFoundation } from '@/scripts/seed-futurescape'

let payload: Payload

describe('Phase 2: Gallery, Artists, Artist Profile (API)', () => {
  beforeAll(async () => {
    const payloadConfig = await config
    payload = await getPayload({ config: payloadConfig })
    await seedFuturescapeFoundation()
  }, 60000)

  it('unauthenticated find returns at least one approved artwork', async () => {
    const result = await payload.find({
      collection: 'artworks',
      where: {
        and: [
          { status: { equals: 'approved' } },
          { visibility: { equals: 'public' } },
        ],
      },
      limit: 10,
    })
    expect(result.docs.length).toBeGreaterThanOrEqual(1)
  })

  it('artist can create draft artwork', async () => {
    const artistLogin = await payload.login({
      collection: 'users',
      data: { email: 'artist@futurescape.local', password: 'password' },
    })
    const artistId = artistLogin.user!.id
    const media = await payload.find({ collection: 'media', limit: 1 })
    const mediaId = media.docs[0]?.id
    const categories = await payload.find({ collection: 'categories', limit: 1 })
    const categoryId = categories.docs[0]?.id
    expect(mediaId).toBeDefined()

    const created = await payload.create({
      collection: 'artworks',
      data: {
        artist: artistId,
        title: 'Phase 2 Test Artwork',
        image: mediaId,
        status: 'draft',
        visibility: 'public',
        ...(categoryId && { category: categoryId }),
      },
    } as any)
    expect(created.id).toBeDefined()
    expect((created as { status?: string }).status).toBe('draft')
  })
})
