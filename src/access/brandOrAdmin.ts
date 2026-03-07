import type { Access } from 'payload'

export const brandOrAdmin: Access = ({ req: { user } }) => {
  return user?.role === 'brand' || user?.role === 'admin'
}
