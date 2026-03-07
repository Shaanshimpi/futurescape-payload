'use client'

import React, { useEffect, useState, useCallback } from 'react'
import { useAuth } from '@/providers/Auth'
import { DashboardShell } from '@/components/futurescape/DashboardShell'
import {
  fetchPendingArtworks,
  updateArtworkStatus,
  fetchUsers,
  fetchCollaborationsAdmin,
  fetchAccessMatrix,
  updateAccessMatrixGlobal,
} from '@/utilities/futurescapeApi'
type Tab = 'access-matrix' | 'moderation' | 'users' | 'collaborations'

type MatrixEntry = { role: string; resource: string; action: string; scope: string; enabled: boolean }

export default function DashboardAdminPage() {
  const { user } = useAuth()
  const [tab, setTab] = useState<Tab>('moderation')
  const [pendingArtworks, setPendingArtworks] = useState<Record<string, unknown>[]>([])
  const [users, setUsers] = useState<Record<string, unknown>[]>([])
  const [collaborations, setCollaborations] = useState<Record<string, unknown>[]>([])
  const [accessMatrixEntries, setAccessMatrixEntries] = useState<MatrixEntry[]>([])
  const [loading, setLoading] = useState(true)
  const [updating, setUpdating] = useState<string | null>(null)
  const [matrixSaving, setMatrixSaving] = useState(false)
  const [rejectingId, setRejectingId] = useState<string | null>(null)
  const [rejectionReason, setRejectionReason] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    const [artRes, usersRes, collabRes, matrixRes] = await Promise.all([
      fetchPendingArtworks(),
      fetchUsers(),
      fetchCollaborationsAdmin(),
      fetchAccessMatrix(),
    ])
    if (artRes.ok) setPendingArtworks(artRes.docs)
    if (usersRes.ok) setUsers(usersRes.docs)
    if (collabRes.ok) setCollaborations(collabRes.docs)
    if (matrixRes.ok && matrixRes.doc?.entries) setAccessMatrixEntries(matrixRes.doc.entries)
    else if (matrixRes.ok) setAccessMatrixEntries([])
    setLoading(false)
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const handleApprove = async (id: string | number) => {
    setUpdating(String(id))
    await updateArtworkStatus(id, { status: 'approved' })
    load()
    setUpdating(null)
  }

  const handleReject = async (id: string | number, reason: string) => {
    setUpdating(String(id))
    setRejectingId(null)
    setRejectionReason('')
    await updateArtworkStatus(id, { status: 'rejected', rejectionReason: reason?.trim() || 'Rejected.' })
    load()
    setUpdating(null)
  }

  const ROLES = ['artist', 'brand', 'manager', 'admin'] as const
  const RESOURCES = [
    'artworks',
    'artistProfiles',
    'collaborations',
    'threads',
    'messages',
    'users',
    'moderation',
    'accessMatrix',
    'analytics',
  ] as const
  const ACTIONS = ['read', 'create', 'update', 'delete', 'approve', 'moderate', 'export'] as const
  const SCOPE_OPTIONS = [
    { value: '', label: '—' },
    { value: 'own', label: 'Own' },
    { value: 'participant', label: 'Participant' },
    { value: 'all', label: 'All' },
    { value: 'none', label: 'None' },
  ] as const

  const getMatrixEntry = (role: string, resource: string, action: string): MatrixEntry | undefined =>
    accessMatrixEntries.find((e) => e.role === role && e.resource === resource && e.action === action)

  const getCellValue = (role: string, resource: string, action: string): string => {
    const e = getMatrixEntry(role, resource, action)
    if (!e || !e.enabled) return ''
    return e.scope || ''
  }

  const handleMatrixCellChange = async (role: string, resource: string, action: string, value: string) => {
    const enabled = value !== ''
    const scope = value || 'none'
    const existing = accessMatrixEntries.find((e) => e.role === role && e.resource === resource && e.action === action)
    const next = existing
      ? accessMatrixEntries.map((e) =>
          e.role === role && e.resource === resource && e.action === action ? { ...e, enabled, scope } : e,
        )
      : [...accessMatrixEntries, { role, resource, action, scope, enabled }]
    setMatrixSaving(true)
    const { ok } = await updateAccessMatrixGlobal({ entries: next })
    setMatrixSaving(false)
    if (ok) setAccessMatrixEntries(next)
  }

  useEffect(() => {
    const hash = typeof window !== 'undefined' ? window.location.hash.slice(1) : ''
    if (hash === 'access-matrix' || hash === 'moderation' || hash === 'users' || hash === 'collaborations') setTab(hash)
  }, [])

  const extraHeader =
    user?.role === 'admin' ? (
      <a
        href="/admin"
        target="_blank"
        rel="noopener noreferrer"
        className="text-xs uppercase tracking-widest opacity-70 hover:opacity-100 transition-opacity"
      >
        Payload Admin
      </a>
    ) : null

  return (
    <DashboardShell title="Admin Dashboard" extraHeader={extraHeader}>
      {loading ? (
        <p className="text-sm opacity-60">Loading…</p>
      ) : (
        <>
          <div className="flex flex-wrap gap-4 mb-6">
            {(['access-matrix', 'moderation', 'users', 'collaborations'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTab(t)}
                className={`px-4 py-2 text-xs uppercase tracking-widest border border-white/20 hover:bg-white/10 transition-colors ${tab === t ? 'bg-white/10' : ''}`}
              >
                {t}
              </button>
            ))}
          </div>

          {tab === 'access-matrix' && (
            <section className="space-y-8">
              <h2 className="text-sm font-bold uppercase tracking-widest opacity-80 mb-4">Access Matrix (global)</h2>
              {matrixSaving && <p className="text-xs opacity-60 mb-2">Saving…</p>}
              {ROLES.map((role) => (
                <div key={role}>
                  <h3 className="text-xs font-semibold tracking-wider opacity-90 mb-2 capitalize">{role}</h3>
                  <div className="overflow-x-auto border border-white/10 rounded">
                    <table className="w-full text-left text-sm">
                      <thead>
                        <tr className="border-b border-white/10 bg-white/5">
                          <th className="py-2 px-3 font-medium opacity-80 text-left">Resource</th>
                          {ACTIONS.map((action) => (
                            <th key={action} className="py-2 px-2 font-medium opacity-80 text-center capitalize">
                              {action}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {RESOURCES.map((resource) => (
                          <tr key={resource} className="border-b border-white/5 last:border-b-0">
                            <td className="py-1.5 px-3 font-medium opacity-90 whitespace-nowrap">
                              {resource === 'artistProfiles'
                                ? 'Artist profiles'
                                : resource === 'accessMatrix'
                                  ? 'Access matrix'
                                  : resource}
                            </td>
                            {ACTIONS.map((action) => {
                              const value = getCellValue(role, resource, action)
                              return (
                                <td key={action} className="py-1 px-2">
                                  <select
                                    value={value}
                                    onChange={(e) => handleMatrixCellChange(role, resource, action, e.target.value)}
                                    disabled={matrixSaving}
                                    className="w-full min-w-[100px] py-1 px-2 text-xs rounded border border-white/20 bg-white/5 text-white focus:ring-1 focus:ring-white/30 focus:border-white/30 disabled:opacity-50"
                                  >
                                    {SCOPE_OPTIONS.map((opt) => (
                                      <option key={opt.value === '' ? 'no-access' : opt.value} value={opt.value}>
                                        {opt.label}
                                      </option>
                                    ))}
                                  </select>
                                </td>
                              )
                            })}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              ))}
            </section>
          )}

          {tab === 'moderation' && (
            <section>
              <h2 className="text-sm font-bold uppercase tracking-widest opacity-80 mb-4">Moderation (pending artworks)</h2>
              {pendingArtworks.length === 0 ? (
                <p className="text-sm opacity-60">No pending artworks.</p>
              ) : (
                <ul className="space-y-4">
                  {pendingArtworks.map((aw) => (
                    <li key={String(aw.id)} className="border border-white/10 p-4 flex flex-col gap-2">
                      <div className="flex items-center justify-between flex-wrap gap-2">
                        <span className="font-medium">{String(aw.title)}</span>
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => handleApprove(aw.id as string)}
                            disabled={updating === String(aw.id)}
                            className="px-3 py-1 text-xs bg-green-600 hover:bg-green-500 uppercase disabled:opacity-50"
                          >
                            Approve
                          </button>
                          <button
                            type="button"
                            onClick={() => setRejectingId(rejectingId === String(aw.id) ? null : String(aw.id))}
                            disabled={updating === String(aw.id)}
                            className="px-3 py-1 text-xs bg-red-600/80 hover:bg-red-500 uppercase disabled:opacity-50"
                          >
                            Reject
                          </button>
                        </div>
                      </div>
                      {rejectingId === String(aw.id) && (
                        <div className="mt-2 flex flex-col gap-2">
                          <label className="text-xs uppercase tracking-widest opacity-60">Rejection reason (optional)</label>
                          <textarea
                            value={rejectionReason}
                            onChange={(e) => setRejectionReason(e.target.value)}
                            placeholder="e.g. Image quality too low, does not meet guidelines..."
                            rows={2}
                            className="w-full bg-white/5 border border-white/10 px-3 py-2 text-sm focus:outline-none focus:border-white/30"
                          />
                          <div className="flex gap-2">
                            <button
                              type="button"
                              onClick={() => handleReject(aw.id as string, rejectionReason)}
                              disabled={updating === String(aw.id)}
                              className="px-3 py-1 text-xs bg-red-600/80 hover:bg-red-500 uppercase disabled:opacity-50"
                            >
                              Confirm reject
                            </button>
                            <button
                              type="button"
                              onClick={() => { setRejectingId(null); setRejectionReason('') }}
                              className="px-3 py-1 text-xs border border-white/20 hover:bg-white/10 uppercase"
                            >
                              Cancel
                            </button>
                          </div>
                        </div>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )}

          {tab === 'users' && (
            <section>
              <h2 className="text-sm font-bold uppercase tracking-widest opacity-80 mb-4">Users</h2>
              {users.length === 0 ? (
                <p className="text-sm opacity-60">No users.</p>
              ) : (
                <ul className="space-y-2">
                  {users.map((u) => (
                    <li key={String(u.id)} className="flex items-center justify-between py-2 border-b border-white/10">
                      <span className="font-medium">{String(u.name ?? u.email)}</span>
                      <span className="text-xs opacity-60">{String(u.role)}</span>
                    </li>
                  ))}
                </ul>
              )}
              {user?.role === 'admin' && (
                <p className="mt-4 text-xs opacity-60">Full user edit in Payload Admin.</p>
              )}
            </section>
          )}

          {tab === 'collaborations' && (
            <section>
              <h2 className="text-sm font-bold uppercase tracking-widest opacity-80 mb-4">Collaborations</h2>
              {collaborations.length === 0 ? (
                <p className="text-sm opacity-60">No collaborations.</p>
              ) : (
                <ul className="space-y-4">
                  {collaborations.map((c) => (
                    <li key={String(c.id)} className="border border-white/10 p-4">
                      <p className="font-medium">{String(c.title)}</p>
                      <p className="text-xs opacity-60 mt-1">Status: {String(c.status)}</p>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )}
        </>
      )}
    </DashboardShell>
  )
}
