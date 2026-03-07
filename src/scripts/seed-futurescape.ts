import { getPayload } from 'payload'
import config from '@/payload.config'
import { DEFAULT_ACCESS_MATRIX_ENTRIES } from '@/config/accessMatrixDefaults'

/**
 * Seed script with varied data for exploring the project.
 * Creates: multiple artists & brands, categories/styles, artist profiles,
 * artworks (draft/pending/approved/rejected), collaborations (all statuses),
 * threads + messages. Idempotent: removes seed users and related data first.
 *
 * Logins (password: password):
 *   Admin:   admin@futurescape.local
 *   Manager: manager@futurescape.local
 *   Artists: artist@futurescape.local, artist2@futurescape.local, artist3@futurescape.local
 *   Brands:  brand@futurescape.local, brand2@futurescape.local
 */
const SEED_EMAILS = [
  'admin@futurescape.local',
  'manager@futurescape.local',
  'artist@futurescape.local',
  'artist2@futurescape.local',
  'artist3@futurescape.local',
  'brand@futurescape.local',
  'brand2@futurescape.local',
]

function getSeedImageFile(): { name: string; data: Buffer; mimetype: string; size: number } {
  const base64 =
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=='
  const data = Buffer.from(base64, 'base64')
  return { name: 'seed-dot.png', data, mimetype: 'image/png', size: data.length }
}

export async function seedFuturescapeFoundation(): Promise<void> {
  const payload = await getPayload({ config: await config })
  payload.logger.info('Seeding Futurescape with varied data...')

  const existing = await payload.find({
    collection: 'users',
    where: { email: { in: SEED_EMAILS } },
  })

  for (const u of existing.docs) {
    await payload.delete({
      collection: 'messages' as any,
      where: { author: { equals: u.id } },
    } as any)
    const threadsRes = await payload.find({
      collection: 'threads' as any,
      where: { participants: { in: [u.id] } },
      limit: 500,
    } as any)
    for (const t of (threadsRes.docs || []) as any[]) {
      await payload.delete({ collection: 'messages' as any, where: { thread: { equals: t.id } } } as any)
      await payload.delete({ collection: 'threads' as any, id: t.id } as any)
    }
    await payload.delete({ collection: 'artist-profiles', where: { user: { equals: u.id } } })
    await payload.delete({ collection: 'artworks', where: { artist: { equals: u.id } } })
    await payload.delete({
      collection: 'collaborations',
      where: { or: [{ brand: { equals: u.id } }, { artist: { equals: u.id } }] },
    })
    await payload.delete({ collection: 'users', id: u.id })
  }

  const slugSuffix = Date.now()

  // ---------- Users ----------
  const admin = await payload.create({
    collection: 'users',
    data: {
      name: 'Admin User',
      email: 'admin@futurescape.local',
      password: 'password',
      role: 'admin',
    },
  })

  await payload.create({
    collection: 'users',
    data: {
      name: 'Manager User',
      email: 'manager@futurescape.local',
      password: 'password',
      role: 'manager',
    },
  })

  const [artist1, artist2, artist3] = await Promise.all([
    payload.create({
      collection: 'users',
      data: {
        name: 'Alex Vega',
        email: 'artist@futurescape.local',
        password: 'password',
        role: 'artist',
      },
    }),
    payload.create({
      collection: 'users',
      data: {
        name: 'Sam Chen',
        email: 'artist2@futurescape.local',
        password: 'password',
        role: 'artist',
      },
    }),
    payload.create({
      collection: 'users',
      data: {
        name: 'Jordan Blake',
        email: 'artist3@futurescape.local',
        password: 'password',
        role: 'artist',
      },
    }),
  ])

  const [brand1, brand2] = await Promise.all([
    payload.create({
      collection: 'users',
      data: {
        name: 'Nexus Studios',
        email: 'brand@futurescape.local',
        password: 'password',
        role: 'brand',
      },
    }),
    payload.create({
      collection: 'users',
      data: {
        name: 'Apex Creative',
        email: 'brand2@futurescape.local',
        password: 'password',
        role: 'brand',
      },
    }),
  ])

  // ---------- Taxonomies ----------
  const [catCinematic, catArch, catAbstract, catPortrait, catExperimental] = await Promise.all([
    payload.create({ collection: 'categories', data: { title: 'Cinematic', slug: `cinematic-${slugSuffix}` } }),
    payload.create({ collection: 'categories', data: { title: 'Architectural', slug: `architectural-${slugSuffix}` } }),
    payload.create({ collection: 'categories', data: { title: 'Abstract', slug: `abstract-${slugSuffix}` } }),
    payload.create({ collection: 'categories', data: { title: 'Portrait', slug: `portrait-${slugSuffix}` } }),
    payload.create({
      collection: 'categories',
      data: { title: 'Experimental', slug: `experimental-${slugSuffix}` },
    }),
  ])

  const [styleHyper, styleBrutalist, styleNeon, styleMinimal, styleSurreal] = await Promise.all([
    payload.create({ collection: 'styles', data: { title: 'Hyper-realism', slug: `hyper-realism-${slugSuffix}` } }),
    payload.create({ collection: 'styles', data: { title: 'Brutalist', slug: `brutalist-${slugSuffix}` } }),
    payload.create({ collection: 'styles', data: { title: 'Neon Noir', slug: `neon-noir-${slugSuffix}` } }),
    payload.create({ collection: 'styles', data: { title: 'Minimal', slug: `minimal-${slugSuffix}` } }),
    payload.create({ collection: 'styles', data: { title: 'Surreal', slug: `surreal-${slugSuffix}` } }),
  ])

  // ---------- Media (reused for all artwork images) ----------
  const imageFile = getSeedImageFile()
  const mediaDoc = await payload.create({
    collection: 'media',
    data: { alt: 'Seed artwork image' },
    file: imageFile,
  })

  // ---------- Artist profiles ----------
  const profile1 = await payload.create({
    collection: 'artist-profiles',
    data: {
      user: artist1.id,
      slug: `alex-vega-${slugSuffix}`,
      title: 'Neural Architect',
      bio: 'AI artist specializing in cinematic and architectural visualization. Former VFX artist, now focused on prompt engineering and generative imagery.',
      location: 'Berlin, DE',
      yearsOfExperience: 5,
      availability: 'available',
      verified: true,
      skills: [{ name: 'Midjourney' }, { name: 'Stable Diffusion' }, { name: 'Runway' }],
      categories: [catCinematic.id, catArch.id],
    },
  })

  const profile2 = await payload.create({
    collection: 'artist-profiles',
    data: {
      user: artist2.id,
      slug: `sam-chen-${slugSuffix}`,
      title: 'Creative Director',
      bio: 'Concept artist and art director. Blending traditional composition with AI tools for advertising and editorial work.',
      location: 'Tokyo, JP',
      yearsOfExperience: 8,
      availability: 'busy',
      verified: true,
      skills: [{ name: 'DALL-E' }, { name: 'Midjourney' }, { name: 'Photoshop' }],
      categories: [catPortrait.id, catAbstract.id],
    },
  })

  const profile3 = await payload.create({
    collection: 'artist-profiles',
    data: {
      user: artist3.id,
      slug: `jordan-blake-${slugSuffix}`,
      title: 'Prompt Engineer',
      bio: 'Experimental and surreal imagery. Pushing boundaries of generative art for galleries and brands.',
      location: 'London, UK',
      yearsOfExperience: 3,
      availability: 'available',
      verified: false,
      skills: [{ name: 'Stable Diffusion' }, { name: 'ControlNet' }],
      categories: [catExperimental.id, catAbstract.id],
    },
  })

  // ---------- Artworks (varied status, tools, categories) ----------
  const artworkData = [
    { artist: artist1, title: 'Vortex 01', slug: `vortex-01-${slugSuffix}`, category: catCinematic, style: styleHyper, aiTool: 'midjourney' as const, status: 'approved' as const },
    { artist: artist1, title: 'Neon Noir', slug: `neon-noir-1-${slugSuffix}`, category: catArch, style: styleNeon, aiTool: 'stable-diffusion' as const, status: 'approved' as const },
    { artist: artist1, title: 'Draft Concept', slug: `draft-concept-${slugSuffix}`, category: catAbstract, style: styleMinimal, aiTool: 'midjourney' as const, status: 'draft' as const },
    { artist: artist1, title: 'Pending Review', slug: `pending-review-${slugSuffix}`, category: catPortrait, style: styleHyper, aiTool: 'dalle' as const, status: 'pending' as const },
    { artist: artist2, title: 'Portrait Series A', slug: `portrait-a-${slugSuffix}`, category: catPortrait, style: styleHyper, aiTool: 'midjourney' as const, status: 'approved' as const },
    { artist: artist2, title: 'Abstract Flow', slug: `abstract-flow-${slugSuffix}`, category: catAbstract, style: styleSurreal, aiTool: 'stable-diffusion' as const, status: 'approved' as const },
    { artist: artist2, title: 'Rejected Piece', slug: `rejected-piece-${slugSuffix}`, category: catExperimental, style: styleBrutalist, aiTool: 'other' as const, status: 'rejected' as const },
    { artist: artist3, title: 'Surreal Landscape', slug: `surreal-landscape-${slugSuffix}`, category: catExperimental, style: styleSurreal, aiTool: 'midjourney' as const, status: 'approved' as const },
    { artist: artist3, title: 'Minimal Grid', slug: `minimal-grid-${slugSuffix}`, category: catAbstract, style: styleMinimal, aiTool: 'stable-diffusion' as const, status: 'pending' as const },
  ]

  for (const aw of artworkData) {
    await payload.create({
      collection: 'artworks',
      data: {
        artist: aw.artist.id,
        slug: aw.slug,
        image: mediaDoc.id,
        title: aw.title,
        description: `${aw.title} – seed description.`,
        category: aw.category.id,
        style: aw.style.id,
        aiTool: aw.aiTool,
        status: aw.status,
        visibility: 'public',
      },
    })
  }

  // ---------- Collaborations (varied statuses; hooks create threads) ----------
  const collab1 = await payload.create({
    collection: 'collaborations',
    data: {
      brand: brand1.id,
      artist: artist1.id,
      slug: `nexus-alex-pilot-${slugSuffix}`,
      title: 'Pilot Campaign – Cinematic Frames',
      description: 'Series of 5 cinematic keyframes for product launch.',
      requirements: 'Hyper-real, 16:9, consistent lighting.',
      status: 'submitted',
    },
  })

  const collab2 = await payload.create({
    collection: 'collaborations',
    data: {
      brand: brand1.id,
      artist: artist2.id,
      slug: `nexus-sam-portraits-${slugSuffix}`,
      title: 'Portrait Series for Brand',
      description: 'Lifestyle portrait set for social campaign.',
      status: 'accepted',
    },
  })

  const collab3 = await payload.create({
    collection: 'collaborations',
    data: {
      brand: brand2.id,
      artist: artist1.id,
      slug: `apex-alex-experimental-${slugSuffix}`,
      title: 'Experimental Visuals',
      description: 'Edgy, surreal visuals for music label.',
      status: 'in_progress',
    },
  })

  const collab4 = await payload.create({
    collection: 'collaborations',
    data: {
      brand: brand2.id,
      artist: artist3.id,
      slug: `apex-jordan-completed-${slugSuffix}`,
      title: 'Completed Project – Gallery',
      description: 'Short run of prints for event.',
      status: 'completed',
    },
  })

  const collab5 = await payload.create({
    collection: 'collaborations',
    data: {
      brand: brand1.id,
      artist: artist3.id,
      slug: `nexus-jordan-cancelled-${slugSuffix}`,
      title: 'Cancelled Brief',
      description: 'Project was deprioritized.',
      status: 'cancelled',
    },
  })

  // ---------- Messages on collaboration threads ----------
  const addMessages = async (collabId: number, brandId: number, artistId: number, lines: [number, string][]) => {
    const threadsRes = await payload.find({
      collection: 'threads' as any,
      where: { collaboration: { equals: collabId } },
      limit: 1,
    } as any)
    const thread = (threadsRes.docs || [])[0] as { id: number } | undefined
    if (!thread) return
    for (const [authorId, body] of lines) {
      await payload.create({
        collection: 'messages' as any,
        data: { thread: thread.id, author: authorId, body },
      } as any)
    }
  }

  await addMessages(collab1.id, brand1.id, artist1.id, [
    [brand1.id, 'Hi, we’d love to work with you on the pilot campaign.'],
    [artist1.id, 'Thanks for reaching out. I can do a set of 5 keyframes.'],
    [brand1.id, 'Perfect. We’ll send the brief and references by EOD.'],
  ])

  await addMessages(collab2.id, brand1.id, artist2.id, [
    [brand1.id, 'We’ve accepted your proposal. Next step: kickoff call?'],
    [artist2.id, 'Sure, I’m free Thursday. Will prepare some mood boards.'],
  ])

  await addMessages(collab3.id, brand2.id, artist1.id, [
    [brand2.id, 'First draft looks great. Can we push the contrast a bit?'],
    [artist1.id, 'Done. I’ve updated the drive link.'],
  ])

  await addMessages(collab4.id, brand2.id, artist3.id, [
    [brand2.id, 'Thanks for the final files. Project marked complete.'],
    [artist3.id, 'Pleasure working with you. Until next time!'],
  ])

  // ---------- Access Matrix global (uses same defaults as Payload onInit) ----------
  // Phase 6: overrideAccess required for seed script (no request user); access rules not applied.
  await payload.updateGlobal({
    slug: 'access-matrix',
    data: { entries: DEFAULT_ACCESS_MATRIX_ENTRIES },
    overrideAccess: true,
  } as any)

  payload.logger.info('Seed complete. Users: 1 admin, 3 artists, 2 brands. Artworks: mixed statuses. Collaborations: submitted, accepted, in_progress, completed, cancelled. Threads + messages. Access Matrix global seeded.')
}
