'use client'

import React, { useMemo, useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { DashboardShell } from '@/components/futurescape/DashboardShell'
import { AUTH_ME_QUERY_KEY, useAuth } from '@/providers/Auth'
import { updateUserById } from '@/utilities/futurescapeApi'

export default function DashboardSettingsPage() {
  const { user } = useAuth()
  const queryClient = useQueryClient()
  const [message, setMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(null)

  const defaults = useMemo(
    () => ({
      name: user?.name ?? '',
      email: user?.email ?? '',
    }),
    [user?.name, user?.email],
  )

  const mutation = useMutation({
    mutationFn: async (payload: { name?: string; email?: string; password?: string }) => {
      if (!user?.id) return { ok: false as const }
      return updateUserById(user.id, payload as any)
    },
    onSuccess: ({ ok }) => {
      if (!ok) {
        setMessage({ type: 'err', text: 'Update failed.' })
        return
      }
      queryClient.invalidateQueries({ queryKey: AUTH_ME_QUERY_KEY })
      setMessage({ type: 'ok', text: 'Account updated.' })
    },
    onError: () => setMessage({ type: 'err', text: 'Update failed.' }),
  })

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const form = e.currentTarget
    const name = (form.querySelector('[name="name"]') as HTMLInputElement)?.value ?? ''
    const email = (form.querySelector('[name="email"]') as HTMLInputElement)?.value ?? ''
    const password = (form.querySelector('[name="password"]') as HTMLInputElement)?.value ?? ''
    const password2 = (form.querySelector('[name="password2"]') as HTMLInputElement)?.value ?? ''

    if (password || password2) {
      if (password.length < 8) {
        setMessage({ type: 'err', text: 'Password must be at least 8 characters.' })
        return
      }
      if (password !== password2) {
        setMessage({ type: 'err', text: 'Passwords do not match.' })
        return
      }
    }

    setMessage(null)
    mutation.mutate({
      name: name.trim() || undefined,
      email: email.trim() || undefined,
      password: password ? password : undefined,
    })
  }

  return (
    <DashboardShell title="Settings">
      <div className="max-w-xl space-y-6">
        <div>
          <h2 className="text-sm font-bold uppercase tracking-widest opacity-80">Account</h2>
          <p className="text-sm opacity-60 mt-2">Update your name, email, and password.</p>
        </div>

        {message ? (
          <p className={`text-sm ${message.type === 'ok' ? 'text-green-400' : 'text-red-400'}`}>{message.text}</p>
        ) : null}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs uppercase tracking-widest opacity-60 mb-1">Name</label>
            <input
              name="name"
              type="text"
              defaultValue={String(defaults.name)}
              className="w-full bg-white/5 border border-white/10 px-3 py-2 text-sm focus:outline-none focus:border-white/30"
            />
          </div>
          <div>
            <label className="block text-xs uppercase tracking-widest opacity-60 mb-1">Email</label>
            <input
              name="email"
              type="email"
              defaultValue={String(defaults.email)}
              className="w-full bg-white/5 border border-white/10 px-3 py-2 text-sm focus:outline-none focus:border-white/30"
            />
          </div>
          <div className="pt-2 border-t border-white/10" />
          <div>
            <label className="block text-xs uppercase tracking-widest opacity-60 mb-1">New password</label>
            <input
              name="password"
              type="password"
              autoComplete="new-password"
              className="w-full bg-white/5 border border-white/10 px-3 py-2 text-sm focus:outline-none focus:border-white/30"
            />
          </div>
          <div>
            <label className="block text-xs uppercase tracking-widest opacity-60 mb-1">Confirm password</label>
            <input
              name="password2"
              type="password"
              autoComplete="new-password"
              className="w-full bg-white/5 border border-white/10 px-3 py-2 text-sm focus:outline-none focus:border-white/30"
            />
          </div>
          <button
            type="submit"
            disabled={mutation.isPending}
            className="px-6 py-2 bg-white text-black text-xs font-bold uppercase tracking-widest disabled:opacity-50"
          >
            {mutation.isPending ? 'Saving…' : 'Save changes'}
          </button>
        </form>
      </div>
    </DashboardShell>
  )
}

