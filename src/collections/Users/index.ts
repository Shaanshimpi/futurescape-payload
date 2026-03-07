import type { CollectionConfig } from 'payload'

import { authenticated } from '../../access/authenticated'
import { anyone } from '../../access/anyone'

const isAdminOrManager = (req: { user?: { role?: string | null } | null }) => {
  return req.user?.role === 'admin' || req.user?.role === 'manager'
}

const createUser: NonNullable<CollectionConfig['access']>['create'] = ({ req, data }) => {
  // Admin/manager can create any user.
  if (isAdminOrManager(req)) return true

  // Public registration: only allow artist/brand roles.
  if (!req.user) {
    const role = (data as any)?.role
    return role === 'artist' || role === 'brand'
  }

  return false
}

const updateUser: NonNullable<CollectionConfig['access']>['update'] = ({ req, id }) => {
  if (!req.user) return false
  if (isAdminOrManager(req)) return true
  return String(req.user.id) === String(id)
}

const deleteUser: NonNullable<CollectionConfig['access']>['delete'] = ({ req }) => {
  return req.user?.role === 'admin' || req.user?.role === 'manager'
}

export const Users: CollectionConfig = {
  slug: 'users',
  access: {
    admin: authenticated,
    create: createUser,
    delete: deleteUser,
    read: anyone,
    update: updateUser,
  },
  admin: {
    defaultColumns: ['name', 'email'],
    useAsTitle: 'name',
  },
  auth: true,
  fields: [
    {
      name: 'name',
      type: 'text',
    },
    {
      name: 'role',
      type: 'select',
      required: true,
      defaultValue: 'artist',
      options: [
        {
          label: 'Artist',
          value: 'artist',
        },
        {
          label: 'Brand',
          value: 'brand',
        },
        {
          label: 'Manager',
          value: 'manager',
        },
        {
          label: 'Admin',
          value: 'admin',
        },
      ],
      admin: {
        description: 'Controls dashboard experience and higher-level permissions.',
      },
    },
    {
      name: 'companyName',
      type: 'text',
      admin: {
        description: 'Brand / company name (for brand role).',
      },
    },
    {
      name: 'website',
      type: 'text',
      admin: {
        description: 'Company or personal website (for brand role).',
      },
    },
    {
      name: 'industry',
      type: 'text',
      admin: {
        description: 'Industry or sector (for brand role).',
      },
    },
  ],
  timestamps: true,
}
