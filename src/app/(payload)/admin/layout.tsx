import { getPayload } from 'payload'
import config from '@payload-config'
import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import React from 'react'

/**
 * Restrict /admin and /admin/* to admin users only. Non-admins are redirected to /dashboard.
 */
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const requestHeaders = await headers()
  const payload = await getPayload({ config })
  const { user } = await payload.auth({ headers: requestHeaders })

  if (!user || (user as { role?: string }).role !== 'admin') {
    redirect('/dashboard')
  }

  return <>{children}</>
}
