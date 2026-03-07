'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import React, { createContext, useCallback, useContext } from 'react'
import type { User } from '@/payload-types'
import type { DashboardRole } from '@/config/dashboardRoles'
import { isDashboardRole } from '@/config/dashboardRoles'

export const AUTH_ME_QUERY_KEY = ['me'] as const

async function fetchMe(): Promise<{ user: User | null }> {
  const res = await fetch('/api/users/me', { credentials: 'include' })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) return { user: null }
  return { user: data.user ?? null }
}

type AuthContextValue = {
  user: User | null
  role: DashboardRole | null
  loading: boolean
  error: string | null
  refetch: () => Promise<void>
  logout: () => Promise<void>
  login: (email: string, password: string) => Promise<void>
  register: (params: { email: string; password: string; name?: string; role: 'artist' | 'brand' }) => Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const queryClient = useQueryClient()

  const {
    data,
    isLoading: loading,
    error: queryError,
    refetch: refetchQuery,
  } = useQuery({
    queryKey: AUTH_ME_QUERY_KEY,
    queryFn: fetchMe,
    retry: false,
  })

  const user = data?.user ?? null
  const role = user?.role && isDashboardRole(user.role) ? user.role : null
  const error = queryError ? String(queryError) : null

  const refetch = useCallback(async () => {
    await queryClient.refetchQueries({ queryKey: AUTH_ME_QUERY_KEY })
  }, [queryClient])

  const loginMutation = useMutation({
    mutationFn: async ({ email, password }: { email: string; password: string }) => {
      const res = await fetch('/api/users/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ email, password }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        const msg = data.errors?.[0]?.message ?? data.message ?? 'Login failed.'
        throw new Error(msg)
      }
      return data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: AUTH_ME_QUERY_KEY })
    },
  })

  const registerMutation = useMutation({
    mutationFn: async (params: {
      email: string
      password: string
      name?: string
      role: 'artist' | 'brand'
    }) => {
      const res = await fetch('/api/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(params),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        const msg = data.errors?.[0]?.message ?? data.message ?? 'Registration failed.'
        throw new Error(msg)
      }
      return data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: AUTH_ME_QUERY_KEY })
    },
  })

  const logout = useCallback(async () => {
    try {
      await fetch('/api/users/logout', { method: 'POST', credentials: 'include' })
    } finally {
      queryClient.setQueryData(AUTH_ME_QUERY_KEY, { user: null })
      window.location.href = '/'
    }
  }, [queryClient])

  const login = useCallback(
    async (email: string, password: string) => {
      await loginMutation.mutateAsync({ email, password })
      await refetch()
    },
    [loginMutation, refetch],
  )

  const register = useCallback(
    async (params: { email: string; password: string; name?: string; role: 'artist' | 'brand' }) => {
      await registerMutation.mutateAsync(params)
      await login(params.email, params.password)
    },
    [registerMutation, login],
  )

  const value: AuthContextValue = {
    user,
    role,
    loading,
    error,
    refetch,
    logout,
    login,
    register,
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within AuthProvider')
  return ctx
}
