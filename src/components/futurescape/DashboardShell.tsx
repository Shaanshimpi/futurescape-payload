'use client'

import React from 'react'
import Link from 'next/link'
import { useAuth } from '@/providers/Auth'
import { LogOut } from 'lucide-react'

type DashboardShellProps = {
  title: string
  children: React.ReactNode
  /** Optional nav links (label, href) for sub-pages */
  navLinks?: Array<{ label: string; href: string }>
  /** Optional extra header action (e.g. Payload Admin link) */
  extraHeader?: React.ReactNode
  /** Optional override for the user label shown in the header */
  userLabel?: string
  /** Optional avatar URL (e.g. artist profile avatar) shown next to user label */
  avatarUrl?: string | null
}

export function DashboardShell({ title, children, navLinks, extraHeader, userLabel, avatarUrl }: DashboardShellProps) {
  const { user, role, logout } = useAuth()
  const displayLabel = userLabel ?? user?.name ?? user?.email

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-white">
      <header className="border-b border-white/10 px-6 py-4 flex items-center justify-between flex-wrap gap-4">
        <div className="flex items-center gap-6">
          <h1 className="text-lg font-bold uppercase tracking-wider">{title}</h1>
          {navLinks?.length ? (
            <nav className="flex gap-4 text-xs uppercase tracking-widest opacity-70">
              {navLinks.map(({ label, href }) => (
                <Link key={href} href={href} className="hover:opacity-100 transition-opacity">
                  {label}
                </Link>
              ))}
            </nav>
          ) : null}
        </div>
        <div className="flex items-center gap-4">
          {extraHeader}
          <Link
            href="/dashboard/settings"
            className="text-xs uppercase tracking-widest opacity-70 hover:opacity-100 transition-opacity"
          >
            Settings
          </Link>
          {displayLabel && (
            <span className="text-xs uppercase tracking-widest opacity-60 flex items-center gap-2">
              {avatarUrl ? (
                <img
                  src={avatarUrl}
                  alt=""
                  className="w-8 h-8 rounded-full object-cover border border-white/20 shrink-0"
                />
              ) : null}
              {displayLabel}
              {role && (
                <span className="inline-flex items-center rounded-full border border-white/20 px-2 py-0.5 text-[10px] uppercase tracking-[0.2em] opacity-70">
                  {role}
                </span>
              )}
            </span>
          )}
          <button
            type="button"
            onClick={() => logout()}
            className="flex items-center gap-2 text-xs uppercase tracking-widest opacity-70 hover:opacity-100 transition-opacity"
          >
            <LogOut size={14} /> Logout
          </button>
        </div>
      </header>
      <main className="p-6">{children}</main>
    </div>
  )
}
