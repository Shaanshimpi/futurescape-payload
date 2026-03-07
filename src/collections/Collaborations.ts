import type { CollectionConfig } from 'payload'
import type { CollectionAfterChangeHook, CollectionBeforeChangeHook } from 'payload'
import { slugField } from 'payload'
import { getAccessMatrixEntries, can } from '@/utilities/accessMatrix'

const setBrandFromUser: CollectionBeforeChangeHook = ({ data, req, operation }) => {
  if (operation === 'create' && req.user?.role === 'brand' && req.user.id) {
    return { ...data, brand: req.user.id }
  }
  return data
}

/** Phase 3: Brand may only edit metadata and set status to cancelled (when draft|submitted). No other status changes. */
const restrictBrandCollaborationUpdate: CollectionBeforeChangeHook = ({ data, req, operation, originalDoc }) => {
  if (operation !== 'update' || req.user?.role !== 'brand') return data
  const out = { ...data }
  const currentStatus = (originalDoc as { status?: string } | undefined)?.status
  if ('status' in out && out.status != null) {
    const allowedCancel = currentStatus === 'draft' || currentStatus === 'submitted'
    if (out.status !== 'cancelled' || !allowedCancel) {
      delete out.status
    }
  }
  delete out.brand
  delete out.artist
  delete out.slug
  return out
}

/** Phase 5: Matrix-driven create — brand can create only if access matrix allows. */
const enforceMatrixBrandCreate: CollectionBeforeChangeHook = async ({ data, req, operation }) => {
  if (operation !== 'create' || req.user?.role !== 'brand') return data
  const entries = await getAccessMatrixEntries(req as any)
  if (!can(entries, 'brand', 'collaborations', 'create')) {
    const err = new Error('Forbidden: permission disabled by access matrix') as Error & { status?: number }
    err.status = 403
    throw err
  }
  return data
}

/** Phase 5: Matrix-driven update — artist can change status only if access matrix allows. */
const enforceMatrixArtistUpdate: CollectionBeforeChangeHook = async ({ data, req, operation }) => {
  if (operation !== 'update' || req.user?.role !== 'artist') return data
  if (!('status' in data) || data.status == null) return data
  const entries = await getAccessMatrixEntries(req as any)
  if (!can(entries, 'artist', 'collaborations', 'update')) {
    const out = { ...data }
    delete out.status
    return out
  }
  return data
}

const createThreadForCollaboration: CollectionAfterChangeHook = async ({ doc, operation, req }) => {
  if (operation !== 'create' || !doc?.id) return doc
  const brandId = typeof doc.brand === 'object' && doc.brand?.id != null ? doc.brand.id : doc.brand
  const artistId = typeof doc.artist === 'object' && doc.artist?.id != null ? doc.artist.id : doc.artist
  if (!brandId || !artistId) return doc
  try {
    await req.payload.create({
      collection: 'threads',
      data: {
        title: (doc.title as string) || 'Collaboration thread',
        participants: [brandId, artistId],
        collaboration: doc.id,
      },
      req,
    })
  } catch (e) {
    req.payload.logger?.warn?.(`Could not create thread for collaboration: ${e instanceof Error ? e.message : String(e)}`)
  }
  return doc
}

const brandOwnCollaborationCreate: NonNullable<CollectionConfig['access']>['create'] = ({ req, data }) => {
  if (!req.user) return false
  if (req.user.role === 'admin') return true
  return req.user.role === 'brand' && req.user.id === data?.brand
}

const brandOrArtistOrAdminRead: NonNullable<CollectionConfig['access']>['read'] = ({ req }) => {
  if (!req.user) return false
  if (req.user.role === 'admin' || req.user.role === 'manager') return true
  const userId = req.user.id
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return {
    or: [
      { brand: { equals: userId } },
      { artist: { equals: userId } },
    ],
  } as any
}

const brandOrArtistOrAdminUpdate: NonNullable<CollectionConfig['access']>['update'] = async ({ req, id }) => {
  if (!req.user) return false
  if (req.user.role === 'admin') return true
  try {
    const doc = await req.payload.findByID({ collection: 'collaborations', id: id as number })
    const brandId = typeof doc?.brand === 'object' ? doc?.brand?.id : doc?.brand
    const artistId = typeof doc?.artist === 'object' ? doc?.artist?.id : doc?.artist
    return req.user.id === brandId || req.user.id === artistId
  } catch {
    return false
  }
}

const adminOnlyDelete: NonNullable<CollectionConfig['access']>['delete'] = ({ req }) => {
  return req.user?.role === 'admin'
}

export const Collaborations: CollectionConfig = {
  slug: 'collaborations',
  access: {
    read: brandOrArtistOrAdminRead,
    create: brandOwnCollaborationCreate,
    update: brandOrArtistOrAdminUpdate,
    delete: adminOnlyDelete,
  },
  admin: {
    useAsTitle: 'title',
    defaultColumns: ['title', 'brand', 'artist', 'status'],
  },
  hooks: {
    beforeChange: [setBrandFromUser, restrictBrandCollaborationUpdate, enforceMatrixBrandCreate, enforceMatrixArtistUpdate],
    afterChange: [createThreadForCollaboration],
  },
  fields: [
    {
      name: 'brand',
      type: 'relationship',
      relationTo: 'users',
      required: true,
    },
    {
      name: 'artist',
      type: 'relationship',
      relationTo: 'users',
      required: true,
    },
    slugField({
      position: undefined,
    }),
    {
      name: 'title',
      type: 'text',
      required: true,
    },
    {
      name: 'description',
      type: 'textarea',
    },
    {
      name: 'requirements',
      type: 'textarea',
    },
    {
      name: 'budget',
      type: 'number',
    },
    {
      name: 'timeline',
      type: 'group',
      fields: [
        { name: 'start', type: 'date' },
        { name: 'end', type: 'date' },
      ],
    },
    {
      name: 'deliverables',
      type: 'textarea',
    },
    {
      name: 'referenceImages',
      type: 'array',
      fields: [
        {
          name: 'image',
          type: 'upload',
          relationTo: 'media',
        },
      ],
    },
    {
      name: 'stylePreferences',
      type: 'relationship',
      relationTo: 'styles',
      hasMany: true,
    },
    {
      name: 'status',
      type: 'select',
      required: true,
      defaultValue: 'draft',
      options: [
        { label: 'Draft', value: 'draft' },
        { label: 'Submitted', value: 'submitted' },
        { label: 'Accepted', value: 'accepted' },
        { label: 'In Progress', value: 'in_progress' },
        { label: 'Completed', value: 'completed' },
        { label: 'Cancelled', value: 'cancelled' },
      ],
    },
  ],
  timestamps: true,
}
