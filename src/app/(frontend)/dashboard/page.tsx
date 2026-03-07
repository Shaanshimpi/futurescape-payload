'use client'

import React, { useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { useAuth } from '@/providers/Auth'
import { getDashboardPathForRole } from '@/config/dashboardRoles'

export default function DashboardPage() {
  const { user, loading } = useAuth()
  const router = useRouter()

  useEffect(() => {
    if (loading) return
    if (!user) {
      router.replace('/auth')
      return
    }
    router.replace(getDashboardPathForRole(user.role))
  }, [user, loading, router])

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#0a0a0a] text-white">
      <p className="text-sm uppercase tracking-widest opacity-60">Redirecting…</p>
    </div>
  )
}
