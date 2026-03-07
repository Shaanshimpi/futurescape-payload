import { getPayload, Payload } from 'payload'
import config from '@/payload.config'
import { describe, it, beforeAll, expect } from 'vitest'
import { seedFuturescapeFoundation } from '@/scripts/seed-futurescape'

let payload: Payload

describe('Phase 0: Foundation', () => {
  beforeAll(async () => {
    const payloadConfig = await config
    payload = await getPayload({ config: payloadConfig })
    await seedFuturescapeFoundation()
  }, 60000)

  it('has users with roles artist, brand, admin', async () => {
    const [artists, brands, admins] = await Promise.all([
      payload.find({ collection: 'users', where: { role: { equals: 'artist' } }, limit: 1 }),
      payload.find({ collection: 'users', where: { role: { equals: 'brand' } }, limit: 1 }),
      payload.find({ collection: 'users', where: { role: { equals: 'admin' } }, limit: 1 }),
    ])
    expect(artists.docs.length).toBeGreaterThanOrEqual(1)
    expect(brands.docs.length).toBeGreaterThanOrEqual(1)
    expect(admins.docs.length).toBeGreaterThanOrEqual(1)
  })

  it('has at least one ArtistProfile', async () => {
    const profiles = await payload.find({ collection: 'artist-profiles', limit: 1 })
    expect(profiles.docs.length).toBeGreaterThanOrEqual(1)
  })

  it('has at least one approved Artwork', async () => {
    const artworks = await payload.find({
      collection: 'artworks',
      where: { status: { equals: 'approved' } },
      limit: 1,
    })
    expect(artworks.docs.length).toBeGreaterThanOrEqual(1)
  })

  it('has at least one Collaboration', async () => {
    const collabs = await payload.find({ collection: 'collaborations', limit: 1 })
    expect(collabs.docs.length).toBeGreaterThanOrEqual(1)
  })
})
