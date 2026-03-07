import type { CollectionConfig } from 'payload'
import type { CollectionBeforeChangeHook } from 'payload'
import { anyone } from '../access/anyone'
import { slugField } from 'payload'
import { getAccessMatrixEntries, can } from '@/utilities/accessMatrix'

const ownArtworkOrAdminCreate: NonNullable<CollectionConfig['access']>['create'] = ({ req, data }) => {
  // DEBUG: access logging for 403 create issues (remove once stable)
  const log = (msg: string, extra?: Record<string, unknown>) => {
    try {
      req.payload?.logger?.info?.({
        msg,
        collection: 'artworks',
        userId: req.user?.id,
        userRole: (req.user as any)?.role,
        artistRawType: typeof (data as any)?.artist,
        artistRaw: (data as any)?.artist,
        dataKeys: data ? Object.keys(data as any) : [],
        ...extra,
      })
    } catch {
      // ignore logging errors
    }
  }

  if (!req.user) {
    log('artworks.create denied: no req.user')
    return false
  }

  if (req.user.role === 'admin') {
    log('artworks.create allowed: admin')
    return true
  }

  if (req.user.role !== 'artist') {
    log('artworks.create denied: not artist')
    return false
  }

  // IMPORTANT:
  // For multipart/form-data (file upload) requests, Payload may evaluate access before
  // form fields are available in `data`. We enforce ownership in hooks by always
  // setting `artist = req.user.id` on create.
  log('artworks.create allowed: artist (artist set server-side)', {
    userIdString: String(req.user.id),
  })
  return true
}

const ownArtworkOrAdminUpdate: NonNullable<CollectionConfig['access']>['update'] = async ({ req, id }) => {
  if (!req.user) return false
  if (req.user.role === 'admin' || req.user.role === 'manager') return true
  if (req.user.role !== 'artist') return false
  try {
    const doc = await req.payload.findByID({ collection: 'artworks', id: id as number })
    const artistId = typeof doc?.artist === 'object' ? doc?.artist?.id : doc?.artist
    return artistId === req.user?.id
  } catch {
    return false
  }
}

const ownArtworkOrAdminDelete: NonNullable<CollectionConfig['access']>['delete'] = async ({ req, id }) => {
  if (!req.user) return false
  if (req.user.role === 'admin') return true
  if (req.user.role !== 'artist') return false
  try {
    const doc = await req.payload.findByID({ collection: 'artworks', id: id as number })
    const artistId = typeof doc?.artist === 'object' ? doc?.artist?.id : doc?.artist
    return artistId === req.user?.id
  } catch {
    return false
  }
}

const publicReadApprovedOrOwner: NonNullable<CollectionConfig['access']>['read'] = ({ req }) => {
  if (!req.user) {
    return {
      and: [{ status: { equals: 'approved' } }, { visibility: { equals: 'public' } }],
    } as any
  }
  if (req.user.role === 'admin' || req.user.role === 'manager') return true
  return {
    or: [
      { artist: { equals: req.user.id } },
      { and: [{ status: { equals: 'approved' } }, { visibility: { equals: 'public' } }] },
    ],
  } as any
}

export const Artworks: CollectionConfig = {
  slug: 'artworks',
  access: {
    read: publicReadApprovedOrOwner,
    create: ownArtworkOrAdminCreate,
    update: ownArtworkOrAdminUpdate,
    delete: ownArtworkOrAdminDelete,
  },
  hooks: {
    beforeValidate: [
      ({ data, operation, req }) => {
        if (operation !== 'create') return data
        if (req.user?.role !== 'artist') return data
        return { ...(data || {}), artist: req.user.id }
      },
    ],
    beforeChange: [
      (async ({ data, req, operation }) => {
        if (operation !== 'create' || req.user?.role !== 'artist') return data
        const entries = await getAccessMatrixEntries(req as any)
        if (!can(entries, 'artist', 'artworks', 'create')) {
          const err = new Error('Forbidden: permission disabled by access matrix') as Error & { status?: number }
          err.status = 403
          throw err
        }
        return data
      }) as CollectionBeforeChangeHook,
      ({ data, operation, req }) => {
        if (operation !== 'create') return data
        if (req.user?.role !== 'artist') return data
        return { ...(data || {}), artist: req.user.id }
      },
    ],
  },
  admin: {
    useAsTitle: 'title',
    defaultColumns: ['title', 'artist', 'status', 'visibility'],
  },
  fields: [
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
      name: 'image',
      type: 'upload',
      relationTo: 'media',
      required: true,
    },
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
      name: 'tags',
      type: 'array',
      fields: [{ name: 'name', type: 'text' }],
    },
    {
      name: 'category',
      type: 'relationship',
      relationTo: 'categories',
    },
    {
      name: 'style',
      type: 'relationship',
      relationTo: 'styles',
    },
    {
      name: 'aiTool',
      type: 'select',
      options: [
        { label: 'Midjourney', value: 'midjourney' },
        { label: 'DALL-E', value: 'dalle' },
        { label: 'Stable Diffusion', value: 'stable-diffusion' },
        { label: 'Other', value: 'other' },
      ],
    },
    {
      name: 'creationDate',
      type: 'date',
    },
    {
      name: 'dimensions',
      type: 'group',
      fields: [
        { name: 'width', type: 'number' },
        { name: 'height', type: 'number' },
      ],
    },
    {
      name: 'status',
      type: 'select',
      required: true,
      defaultValue: 'draft',
      options: [
        { label: 'Draft', value: 'draft' },
        { label: 'Pending', value: 'pending' },
        { label: 'Approved', value: 'approved' },
        { label: 'Rejected', value: 'rejected' },
      ],
    },
    {
      name: 'visibility',
      type: 'select',
      required: true,
      defaultValue: 'public',
      options: [
        { label: 'Public', value: 'public' },
        { label: 'Private', value: 'private' },
        { label: 'Unlisted', value: 'unlisted' },
      ],
    },
    {
      name: 'rejectionReason',
      type: 'textarea',
      admin: { description: 'Optional reason when status is rejected (admin).' },
    },
  ],
  timestamps: true,
}
