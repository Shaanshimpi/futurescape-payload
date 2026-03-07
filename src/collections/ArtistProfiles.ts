import type { CollectionConfig } from 'payload'
import { anyone } from '../access/anyone'
import { slugField } from 'payload'

const ownArtistProfileOrAdminCreate: NonNullable<CollectionConfig['access']>['create'] = ({ req, data }) => {
  if (!req.user) return false
  if (req.user.role === 'admin') return true
  if (req.user.role !== 'artist') return false
  return String(req.user.id) === String((data as any)?.user)
}

const ownArtistProfileOrAdminUpdate: NonNullable<CollectionConfig['access']>['update'] = async ({ req, id }) => {
  if (!req.user) return false
  if (req.user.role === 'admin') return true
  if (req.user.role !== 'artist') return false
  try {
    const doc = await req.payload.findByID({ collection: 'artist-profiles', id: id as number })
    const userId = typeof doc?.user === 'object' ? doc?.user?.id : doc?.user
    return userId === req.user?.id
  } catch {
    return false
  }
}

const ownArtistProfileOrAdminDelete: NonNullable<CollectionConfig['access']>['delete'] = ({ req }) => {
  if (!req.user) return false
  return req.user.role === 'admin'
}

export const ArtistProfiles: CollectionConfig = {
  slug: 'artist-profiles',
  access: {
    read: anyone,
    create: ownArtistProfileOrAdminCreate,
    update: ownArtistProfileOrAdminUpdate,
    delete: ownArtistProfileOrAdminDelete,
  },
  admin: {
    useAsTitle: 'slug',
    defaultColumns: ['slug', 'title', 'user'],
  },
  fields: [
    {
      name: 'user',
      type: 'relationship',
      relationTo: 'users',
      required: true,
      unique: true,
    },
    slugField({
      position: undefined,
    }),
    {
      name: 'bio',
      type: 'textarea',
    },
    {
      name: 'location',
      type: 'text',
    },
    {
      name: 'website',
      type: 'text',
    },
    {
      name: 'socialLinks',
      type: 'array',
      fields: [
        { name: 'platform', type: 'text' },
        { name: 'url', type: 'text' },
      ],
    },
    {
      name: 'avatar',
      type: 'upload',
      relationTo: 'media',
    },
    {
      name: 'cover',
      type: 'upload',
      relationTo: 'media',
    },
    {
      name: 'title',
      type: 'text',
    },
    {
      name: 'yearsOfExperience',
      type: 'number',
    },
    {
      name: 'skills',
      type: 'array',
      fields: [{ name: 'name', type: 'text' }],
    },
    {
      name: 'categories',
      type: 'relationship',
      relationTo: 'categories',
      hasMany: true,
    },
    {
      name: 'availability',
      type: 'select',
      options: [
        { label: 'Available', value: 'available' },
        { label: 'Busy', value: 'busy' },
        { label: 'Unavailable', value: 'unavailable' },
      ],
    },
    {
      name: 'contact',
      type: 'group',
      fields: [
        { name: 'email', type: 'text' },
        { name: 'phone', type: 'text' },
      ],
    },
    {
      name: 'verified',
      type: 'checkbox',
      defaultValue: false,
    },
  ],
  timestamps: true,
}
