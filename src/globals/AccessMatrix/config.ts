import type { GlobalConfig } from 'payload'

/** Read: any authenticated user (so dashboards can show/hide nav by matrix). Update: manager/admin only. */
const authenticatedRead = ({ req }: { req: { user?: { role?: string } | null } }) => Boolean(req.user)

const managerOrAdminUpdate = ({ req }: { req: { user?: { role?: string } | null } }) => {
  const role = req.user?.role
  return role === 'admin' || role === 'manager'
}

export const AccessMatrixGlobal: GlobalConfig = {
  slug: 'access-matrix',
  label: 'Access Matrix',
  access: {
    read: authenticatedRead,
    update: managerOrAdminUpdate,
  },
  fields: [
    {
      name: 'entries',
      type: 'array',
      label: 'Entries',
      admin: {
        description: 'Permission matrix: role + resource + action + scope. Toggle enabled per row. Editable in /dashboard (admin/manager).',
      },
      fields: [
        {
          name: 'role',
          type: 'select',
          required: true,
          options: [
            { label: 'Artist', value: 'artist' },
            { label: 'Brand', value: 'brand' },
            { label: 'Manager', value: 'manager' },
            { label: 'Admin', value: 'admin' },
          ],
        },
        {
          name: 'resource',
          type: 'select',
          required: true,
          options: [
            { label: 'Artworks', value: 'artworks' },
            { label: 'Artist Profiles', value: 'artistProfiles' },
            { label: 'Collaborations', value: 'collaborations' },
            { label: 'Threads', value: 'threads' },
            { label: 'Messages', value: 'messages' },
            { label: 'Users', value: 'users' },
            { label: 'Moderation', value: 'moderation' },
            { label: 'Access Matrix', value: 'accessMatrix' },
            { label: 'Analytics', value: 'analytics' },
          ],
        },
        {
          name: 'action',
          type: 'select',
          required: true,
          options: [
            { label: 'Read', value: 'read' },
            { label: 'Create', value: 'create' },
            { label: 'Update', value: 'update' },
            { label: 'Delete', value: 'delete' },
            { label: 'Approve', value: 'approve' },
            { label: 'Moderate', value: 'moderate' },
            { label: 'Export', value: 'export' },
          ],
        },
        {
          name: 'scope',
          type: 'select',
          required: true,
          options: [
            { label: 'Own', value: 'own' },
            { label: 'Participant', value: 'participant' },
            { label: 'All', value: 'all' },
            { label: 'None', value: 'none' },
          ],
        },
        {
          name: 'enabled',
          type: 'checkbox',
          required: true,
          defaultValue: true,
        },
      ],
    },
  ],
}
