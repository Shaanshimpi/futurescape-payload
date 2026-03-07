import type { CollectionConfig } from 'payload'

const participantsOrAdminRead: NonNullable<CollectionConfig['access']>['read'] = ({ req }) => {
  if (!req.user) return false
  if (req.user.role === 'admin') return true
  // hasMany: restrict to threads where participants array includes this user
  return {
    participants: { in: [req.user.id] },
  }
}

const participantsOrAdminCreate: NonNullable<CollectionConfig['access']>['create'] = ({ req, data }) => {
  if (!req.user) return false
  if (req.user.role === 'admin') return true
  const participants = (data?.participants ?? []) as Array<{ id?: number | string } | number | string>
  const participantIds = participants.map((p) => (typeof p === 'object' && p?.id != null ? p.id : p))
  return participantIds.some((id) => String(id) === String(req.user?.id))
}

const participantsOrAdminUpdate: NonNullable<CollectionConfig['access']>['update'] = async ({ req, id }) => {
  if (!req.user) return false
  if (req.user.role === 'admin') return true
  try {
    const doc = await req.payload.findByID({ collection: 'threads', id: id as number })
    const participants = (doc?.participants ?? []) as Array<{ id?: number | string } | number | string>
    const participantIds = participants.map((p) => (typeof p === 'object' && p?.id != null ? p.id : p))
    return participantIds.some((pid) => String(pid) === String(req.user?.id))
  } catch {
    return false
  }
}

const adminOnlyDelete: NonNullable<CollectionConfig['access']>['delete'] = ({ req }) => {
  return req.user?.role === 'admin'
}

export const Threads: CollectionConfig = {
  slug: 'threads',
  access: {
    read: participantsOrAdminRead,
    create: participantsOrAdminCreate,
    update: participantsOrAdminUpdate,
    delete: adminOnlyDelete,
  },
  admin: {
    useAsTitle: 'title',
    defaultColumns: ['title', 'participants', 'collaboration'],
  },
  fields: [
    {
      name: 'title',
      type: 'text',
      required: true,
    },
    {
      name: 'participants',
      type: 'relationship',
      relationTo: 'users',
      hasMany: true,
      required: true,
    },
    {
      name: 'collaboration',
      type: 'relationship',
      relationTo: 'collaborations',
      required: false,
    },
  ],
  timestamps: true,
}

