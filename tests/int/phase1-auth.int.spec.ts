/**
 * @vitest-environment node
 * Phase 1 auth tests use payload.login() which uses jose; jose fails under jsdom (Uint8Array instanceof check).
 */
import { getPayload, Payload } from 'payload'
import config from '@/payload.config'
import { describe, it, beforeAll, expect } from 'vitest'
import { seedFuturescapeFoundation } from '@/scripts/seed-futurescape'

let payload: Payload

describe('Phase 1: Auth + Dashboard shell', () => {
  beforeAll(async () => {
    const payloadConfig = await config
    payload = await getPayload({ config: payloadConfig })
    await seedFuturescapeFoundation()
  }, 60000)

  it('login returns token and user with role', async () => {
    const result = await payload.login({
      collection: 'users',
      data: {
        email: 'artist@futurescape.local',
        password: 'password',
      },
    })
    expect(result).toBeDefined()
    expect(result.user).toBeDefined()
    expect(result.token).toBeDefined()
    expect(result.user!.email).toBe('artist@futurescape.local')
    expect(result.user!.role).toBe('artist')
  })

  it('register creates user with role and login works', async () => {
    const email = `brand-${Date.now()}@futurescape.local`
    await payload.create({
      collection: 'users',
      data: {
        name: 'Test Brand',
        email,
        password: 'password',
        role: 'brand',
      },
    })
    const result = await payload.login({
      collection: 'users',
      data: { email, password: 'password' },
    })
    expect(result.user).toBeDefined()
    expect(result.user!.role).toBe('brand')
  })
})
