import type { CollectionConfig } from 'payload'

const participantMessagesRead: NonNullable<CollectionConfig['access']>['read'] = async ({ req }) => {
  if (!req.user) return false
  if (req.user.role === 'admin') return true
  try {
    const threads = await req.payload.find({
      collection: 'threads',
      where: {
        participants: { in: [req.user.id] },
      },
      limit: 100,
    })
    if (!threads.docs.length) return false
    const threadIds = threads.docs.map((t) => t.id)
    return {
      thread: { in: threadIds },
    }
  } catch {
    return false
  }
}

const participantMessagesCreate: NonNullable<CollectionConfig['access']>['create'] = async ({ req, data }) => {
  if (!req.user) return false
  if (req.user.role === 'admin') return true
  const threadId = data?.thread
  const author = data?.author
  if (!threadId || !author) return false
  if (String(author) !== String(req.user.id)) return false
  try {
    const thread = await req.payload.findByID({ collection: 'threads', id: threadId as number })
    const participants = (thread?.participants ?? []) as Array<{ id?: number | string } | number | string>
    const participantIds = participants.map((p) => (typeof p === 'object' && p?.id != null ? p.id : p))
    return participantIds.some((pid) => String(pid) === String(req.user?.id))
  } catch {
    return false
  }
}

const adminOnlyUpdate: NonNullable<CollectionConfig['access']>['update'] = ({ req }) => {
  return req.user?.role === 'admin'
}

const adminOnlyDeleteMessage: NonNullable<CollectionConfig['access']>['delete'] = ({ req }) => {
  return req.user?.role === 'admin'
}

export const Messages: CollectionConfig = {
  slug: 'messages',
  access: {
    read: participantMessagesRead,
    create: participantMessagesCreate,
    update: adminOnlyUpdate,
    delete: adminOnlyDeleteMessage,
  },
  admin: {
    useAsTitle: 'body',
    defaultColumns: ['thread', 'author', 'createdAt'],
  },
  fields: [
    {
      name: 'thread',
      type: 'relationship',
      relationTo: 'threads',
      required: true,
    },
    {
      name: 'author',
      type: 'relationship',
      relationTo: 'users',
      required: true,
    },
    {
      name: 'body',
      type: 'textarea',
      required: true,
    },
  ],
  timestamps: true,
}

