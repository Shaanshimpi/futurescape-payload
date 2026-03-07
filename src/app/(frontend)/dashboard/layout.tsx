'use client'

import React, { useEffect } from 'react'
import { usePathname, useRouter } from 'next/navigation'
import { useAuth } from '@/providers/Auth'
import {
  getDashboardPathForRole,
  isRoleAllowedAccessToSegment,
  isAllowedDashboardSegment,
} from '@/config/dashboardRoles'

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth()
  const router = useRouter()
  const pathname = usePathname()

  useEffect(() => {
    if (loading) return
    if (!user) {
      router.replace('/auth')
      return
    }
    const segment = pathname?.split('/').filter(Boolean)[1] // dashboard/[segment]
    if (pathname === '/dashboard' || pathname === '/dashboard/') {
      router.replace(getDashboardPathForRole(user.role))
      return
    }
    if (segment && isAllowedDashboardSegment(segment) && !isRoleAllowedAccessToSegment(user.role, segment)) {
      router.replace(getDashboardPathForRole(user.role))
    }
  }, [user, loading, router, pathname])

  // Allow document to scroll on dashboard (override futurescape.css height: 100% lock)
  useEffect(() => {
    const isDashboard = pathname?.startsWith('/dashboard')
    const el = document.documentElement
    if (isDashboard) el.classList.add('dashboard-scroll')
    return () => el.classList.remove('dashboard-scroll')
  }, [pathname])

  if (loading || !user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#0a0a0a] text-white">
        <p className="text-sm uppercase tracking-widest opacity-60">Loading…</p>
      </div>
    )
  }

  return <>{children}</>
}
