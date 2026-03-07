import type { Access } from 'payload'

export const artistOrAdmin: Access = ({ req: { user } }) => {
  return user?.role === 'artist' || user?.role === 'admin'
}
