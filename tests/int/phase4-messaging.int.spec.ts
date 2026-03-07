/**
 * @vitest-environment node
 * Phase 4: Threads and messages between brand and artist.
 */
import { getPayload, Payload } from 'payload'
import config from '@/payload.config'
import { describe, it, beforeAll, expect } from 'vitest'
import { seedFuturescapeFoundation } from '@/scripts/seed-futurescape'

let payload: Payload

describe('Phase 4: Basic messaging', () => {
  beforeAll(async () => {
    const payloadConfig = await config
    payload = await getPayload({ config: payloadConfig })
    await seedFuturescapeFoundation()
  }, 60000)

  it('creates a thread between brand and artist', async () => {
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

    const thread = await payload.create({
      // new collections may not yet be in generated payload types; cast to any
      collection: 'threads' as any,
      data: {
        title: 'Phase 4 Test Thread',
        participants: [brand!.id, artist!.id],
      },
    } as any)

    expect(thread.id).toBeDefined()
    expect(Array.isArray((thread as { participants?: unknown }).participants)).toBe(true)
  })

  it('stores messages that both participants can read', async () => {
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

    const thread = await payload.create({
      collection: 'threads' as any,
      data: {
        title: 'Phase 4 Messages Thread',
        participants: [brand!.id, artist!.id],
      },
    } as any)

    await payload.create({
      collection: 'messages' as any,
      data: {
        thread: thread.id,
        author: brand!.id,
        body: 'Hello from brand in Phase 4 test.',
      },
    } as any)

    await payload.create({
      collection: 'messages' as any,
      data: {
        thread: thread.id,
        author: artist!.id,
        body: 'Reply from artist in Phase 4 test.',
      },
    } as any)

    const messages = await payload.find({
      collection: 'messages' as any,
      where: {
        thread: { equals: thread.id },
      },
      sort: 'createdAt',
      limit: 10,
    } as any)

    expect(messages.docs.length).toBeGreaterThanOrEqual(2)
    const bodies = messages.docs.map((m) => (m as { body?: string }).body)
    expect(bodies).toContain('Hello from brand in Phase 4 test.')
    expect(bodies).toContain('Reply from artist in Phase 4 test.')
  })
})

