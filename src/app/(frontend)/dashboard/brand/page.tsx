'use client'

import React, { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useAuth } from '@/providers/Auth'
import { DashboardShell } from '@/components/futurescape/DashboardShell'
import { fetchArtistProfiles } from '@/utilities/futurescapeApi'
import {
  fetchCollaborationsAsBrand,
  createCollaboration,
  updateCollaboration,
  updateUserById,
  fetchAccessMatrix,
  canFromEntries,
} from '@/utilities/futurescapeApi'

type Tab = 'discovery' | 'new' | 'collaborations' | 'profile'

type ArtistItem = {
  id: string
  userId: string
  name: string
  role: string
  location: string
  specialty: string
  avatar: string
}

export default function DashboardBrandPage() {
  const { user } = useAuth()
  const queryClient = useQueryClient()
  const searchParams = useSearchParams()
  const [tab, setTab] = useState<Tab>('discovery')
  const [submitting, setSubmitting] = useState(false)
  const [message, setMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(null)
  const [preselectedArtistId, setPreselectedArtistId] = useState<string>('')
  const [editingId, setEditingId] = useState<string | null>(null)

  const displayName = (user?.name || user?.email || '') || undefined

  const { data: profilesRes, isLoading: artistsLoading } = useQuery({
    queryKey: ['artistProfiles'],
    queryFn: fetchArtistProfiles,
  })

  const { data: collabRes, isLoading: collabsLoading } = useQuery({
    queryKey: ['collabsBrand', user?.id],
    queryFn: () => fetchCollaborationsAsBrand(user!.id),
    enabled: Boolean(user?.id),
  })

  const { data: matrixRes } = useQuery({
    queryKey: ['accessMatrix'],
    queryFn: fetchAccessMatrix,
  })
  const matrixEntries = matrixRes?.ok ? matrixRes.doc?.entries : undefined
  const canCreateCollaboration = useMemo(
    () => (matrixEntries ? canFromEntries(matrixEntries, 'brand', 'collaborations', 'create') : false),
    [matrixEntries],
  )

  const artists: ArtistItem[] = useMemo(() => (profilesRes?.ok ? profilesRes.items : []), [profilesRes])
  const collaborations: Record<string, unknown>[] = useMemo(() => (collabRes?.ok ? collabRes.docs : []), [collabRes])
  const loading = artistsLoading || collabsLoading

  const handleNewCollaboration = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (!user?.id) return
    const form = e.currentTarget
    const artistId = (form.querySelector('[name="artist"]') as HTMLSelectElement)?.value
    const title = (form.querySelector('[name="title"]') as HTMLInputElement)?.value
    const description = (form.querySelector('[name="description"]') as HTMLTextAreaElement)?.value
    const requirements = (form.querySelector('[name="requirements"]') as HTMLTextAreaElement)?.value
    if (!artistId || !title?.trim()) {
      setMessage({ type: 'err', text: 'Artist and title are required.' })
      return
    }
    setSubmitting(true)
    setMessage(null)
    const { ok } = await createCollaboration({
      brand: user.id,
      artist: Number(artistId),
      title: title.trim(),
      description: description?.trim() ?? '',
      requirements: requirements?.trim() ?? '',
      status: 'submitted',
    })
    setSubmitting(false)
    setMessage(ok ? { type: 'ok', text: 'Request sent.' } : { type: 'err', text: 'Failed to send.' })
    if (ok) {
      queryClient.invalidateQueries({ queryKey: ['collabsBrand', user.id] })
      setTab('collaborations')
    }
  }

  const updateCollabMutation = useMutation({
    mutationFn: ({ id, data }: { id: string | number; data: Record<string, unknown> }) => updateCollaboration(id, data),
    onSuccess: () => {
      if (user?.id) queryClient.invalidateQueries({ queryKey: ['collabsBrand', user.id] })
    },
  })

  const updateProfileMutation = useMutation({
    mutationFn: (data: Record<string, unknown>) => updateUserById(user!.id, data),
    onSuccess: ({ ok }) => {
      if (ok) {
        queryClient.invalidateQueries({ queryKey: ['me'] })
        setMessage({ type: 'ok', text: 'Profile saved.' })
      } else {
        setMessage({ type: 'err', text: 'Save failed.' })
      }
    },
    onError: () => setMessage({ type: 'err', text: 'Save failed.' }),
  })

  const handleCancel = (id: string | number) => {
    updateCollabMutation.mutate({ id, data: { status: 'cancelled' } })
  }

  const handleEdit = (id: string | number) => {
    setEditingId((prev) => (String(prev) === String(id) ? null : String(id)))
  }

  const handleSaveEdit = (e: React.FormEvent<HTMLFormElement>, id: string | number) => {
    e.preventDefault()
    const form = e.currentTarget
    const title = (form.querySelector('[name="title"]') as HTMLInputElement)?.value
    const description = (form.querySelector('[name="description"]') as HTMLTextAreaElement)?.value
    const requirements = (form.querySelector('[name="requirements"]') as HTMLTextAreaElement)?.value
    updateCollabMutation.mutate({
      id,
      data: {
        title: title?.trim() ?? '',
        description: description?.trim() ?? '',
        requirements: requirements?.trim() ?? '',
      },
    })
    setEditingId(null)
  }

  // Deep link: ?artist=userId and/or #new → open New request with artist preselected (only if matrix allows)
  useEffect(() => {
    const artistFromUrl = searchParams?.get('artist') ?? null
    const hash = typeof window !== 'undefined' ? window.location.hash.slice(1) : ''
    const tabFromHash = (hash === 'discovery' || hash === 'new' || hash === 'collaborations' || hash === 'profile') ? hash : null
    if (artistFromUrl) setPreselectedArtistId(artistFromUrl)
    if (tabFromHash && tabFromHash !== 'new') setTab(tabFromHash)
    else if (tabFromHash === 'new' && canCreateCollaboration) setTab('new')
    else if (artistFromUrl && canCreateCollaboration) setTab('new')
  }, [searchParams, canCreateCollaboration])

  // If matrix disables create, leave "new" tab
  useEffect(() => {
    if (!canCreateCollaboration && tab === 'new') setTab('discovery')
  }, [canCreateCollaboration, tab])

  const extraHeader = (
    <Link href="/dashboard/messages" className="text-xs uppercase tracking-widest opacity-70 hover:opacity-100 transition-opacity">
      Messages
    </Link>
  )

  return (
    <DashboardShell title="Brand Dashboard" userLabel={displayName} extraHeader={extraHeader}>
      {loading && tab !== 'new' && tab !== 'profile' ? (
        <p className="text-sm opacity-60">Loading…</p>
      ) : (
        <>
          <div className="flex flex-wrap gap-4 mb-6">
            {(['discovery', 'new', 'collaborations', 'profile'] as const)
              .filter((t) => t !== 'new' || canCreateCollaboration)
              .map((t) => (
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

          {tab === 'discovery' && (
            <section>
              <h2 className="text-sm font-bold uppercase tracking-widest opacity-80 mb-4">Artists</h2>
              {artists.length === 0 ? (
                <p className="text-sm opacity-60">No artists found.</p>
              ) : (
                <ul className="grid gap-4 sm:grid-cols-2">
                  {artists.map((a) => (
                    <li key={a.id} className="border border-white/10 p-4 flex items-center gap-4">
                      {a.avatar ? (
                        <img src={a.avatar} alt="" className="w-12 h-12 object-cover rounded-full" />
                      ) : (
                        <div className="w-12 h-12 rounded-full bg-white/10" />
                      )}
                      <div className="flex-1 min-w-0">
                        <p className="font-medium truncate">{a.name}</p>
                        <p className="text-xs opacity-60">{a.specialty} · {a.location}</p>
                      </div>
                      {canCreateCollaboration ? (
                        <Link
                          href={`/dashboard/brand?artist=${encodeURIComponent(a.userId)}#new`}
                          className="text-xs uppercase tracking-widest opacity-80 hover:opacity-100"
                          onClick={() => {
                            setPreselectedArtistId(a.userId)
                            setTab('new')
                          }}
                        >
                          Request
                        </Link>
                      ) : (
                        <span className="text-xs uppercase tracking-widest opacity-40">Request (disabled)</span>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )}

          {tab === 'new' && (
            <section className="max-w-xl">
              <h2 className="text-sm font-bold uppercase tracking-widest opacity-80 mb-4">New collaboration request</h2>
              {message && (
                <p className={`mb-4 text-sm ${message.type === 'ok' ? 'text-green-400' : 'text-red-400'}`}>
                  {message.text}
                </p>
              )}
              <form onSubmit={handleNewCollaboration} className="space-y-4">
                <div>
                  <label className="block text-xs uppercase tracking-widest opacity-60 mb-1">Artist *</label>
                  <select
                    name="artist"
                    required
                    value={preselectedArtistId}
                    onChange={(e) => setPreselectedArtistId(e.target.value)}
                    className="w-full bg-white/5 border border-white/10 px-3 py-2 text-sm focus:outline-none focus:border-white/30"
                  >
                    <option value="">Select artist</option>
                    {artists.filter((a) => a.userId).map((a) => (
                      <option key={a.id} value={a.userId}>{a.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs uppercase tracking-widest opacity-60 mb-1">Title *</label>
                  <input
                    name="title"
                    type="text"
                    required
                    className="w-full bg-white/5 border border-white/10 px-3 py-2 text-sm focus:outline-none focus:border-white/30"
                  />
                </div>
                <div>
                  <label className="block text-xs uppercase tracking-widest opacity-60 mb-1">Description</label>
                  <textarea
                    name="description"
                    rows={3}
                    className="w-full bg-white/5 border border-white/10 px-3 py-2 text-sm focus:outline-none focus:border-white/30"
                  />
                </div>
                <div>
                  <label className="block text-xs uppercase tracking-widest opacity-60 mb-1">Requirements</label>
                  <textarea
                    name="requirements"
                    rows={2}
                    className="w-full bg-white/5 border border-white/10 px-3 py-2 text-sm focus:outline-none focus:border-white/30"
                  />
                </div>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-6 py-2 bg-white text-black text-xs font-bold uppercase tracking-widest disabled:opacity-50"
                >
                  {submitting ? 'Sending…' : 'Send request'}
                </button>
              </form>
            </section>
          )}

          {tab === 'collaborations' && (
            <section>
              <h2 className="text-sm font-bold uppercase tracking-widest opacity-80 mb-4">My collaborations</h2>
              {collaborations.length === 0 ? (
                <p className="text-sm opacity-60">No collaborations yet.</p>
              ) : (
                <ul className="space-y-4">
                  {collaborations.map((c) => (
                    <li key={String(c.id)} className="border border-white/10 p-4 flex flex-wrap items-center justify-between gap-2">
                      <div className="min-w-0">
                        <p className="font-medium truncate">{String((c as any).title)}</p>
                        <p className="text-xs opacity-60 mt-1">
                          Status: {String((c as any).status)}
                          {(c as any).artist && typeof (c as any).artist === 'object' && (c as any).artist?.name
                            ? ` · Artist: ${String((c as any).artist.name)}`
                            : ''}
                        </p>

                        {editingId === String(c.id) ? (
                          <form onSubmit={(e) => handleSaveEdit(e, c.id as string)} className="mt-3 space-y-2">
                            <input
                              name="title"
                              type="text"
                              defaultValue={String((c as any).title ?? '')}
                              className="w-full bg-white/5 border border-white/10 px-3 py-2 text-sm focus:outline-none focus:border-white/30"
                            />
                            <textarea
                              name="description"
                              rows={2}
                              defaultValue={String((c as any).description ?? '')}
                              className="w-full bg-white/5 border border-white/10 px-3 py-2 text-sm focus:outline-none focus:border-white/30"
                            />
                            <textarea
                              name="requirements"
                              rows={2}
                              defaultValue={String((c as any).requirements ?? '')}
                              className="w-full bg-white/5 border border-white/10 px-3 py-2 text-sm focus:outline-none focus:border-white/30"
                            />
                            <div className="flex gap-2">
                              <button
                                type="submit"
                                disabled={updateCollabMutation.isPending}
                                className="px-3 py-1 text-xs bg-white text-black hover:bg-white/90 uppercase disabled:opacity-50"
                              >
                                Save
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingId(null)}
                                className="px-3 py-1 text-xs border border-white/20 hover:bg-white/10 uppercase"
                              >
                                Cancel
                              </button>
                            </div>
                          </form>
                        ) : null}
                      </div>

                      <div className="flex items-center gap-2">
                        {['draft', 'submitted'].includes(String((c as any).status)) ? (
                          <>
                            <button
                              type="button"
                              onClick={() => handleEdit(c.id as string)}
                              className="px-3 py-1 text-xs border border-white/20 hover:bg-white/10 uppercase"
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => handleCancel(c.id as string)}
                              disabled={updateCollabMutation.isPending}
                              className="px-3 py-1 text-xs bg-red-600/80 hover:bg-red-500 uppercase disabled:opacity-50"
                            >
                              Cancel
                            </button>
                          </>
                        ) : null}
                        <Link
                          href={`/dashboard/messages?collaboration=${c.id}`}
                          className="text-xs uppercase tracking-widest opacity-70 hover:opacity-100"
                        >
                          Message
                        </Link>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )}

          {tab === 'profile' && (
            <section className="max-w-xl">
              <h2 className="text-sm font-bold uppercase tracking-widest opacity-80 mb-4">Brand profile</h2>
              {message && tab === 'profile' && (
                <p className={`mb-4 text-sm ${message.type === 'ok' ? 'text-green-400' : 'text-red-400'}`}>
                  {message.text}
                </p>
              )}
              <form
                onSubmit={(e) => {
                  e.preventDefault()
                  const form = e.currentTarget
                  const companyName = (form.querySelector('[name="companyName"]') as HTMLInputElement)?.value
                  const website = (form.querySelector('[name="website"]') as HTMLInputElement)?.value
                  const industry = (form.querySelector('[name="industry"]') as HTMLInputElement)?.value
                  setMessage(null)
                  updateProfileMutation.mutate({
                    companyName: companyName?.trim() ?? '',
                    website: website?.trim() ?? '',
                    industry: industry?.trim() ?? '',
                  })
                }}
                className="space-y-4"
              >
                <div>
                  <label className="block text-xs uppercase tracking-widest opacity-60 mb-1">Company name</label>
                  <input
                    name="companyName"
                    type="text"
                    defaultValue={String((user as any)?.companyName ?? '')}
                    className="w-full bg-white/5 border border-white/10 px-3 py-2 text-sm focus:outline-none focus:border-white/30"
                  />
                </div>
                <div>
                  <label className="block text-xs uppercase tracking-widest opacity-60 mb-1">Website</label>
                  <input
                    name="website"
                    type="url"
                    defaultValue={String((user as any)?.website ?? '')}
                    placeholder="https://"
                    className="w-full bg-white/5 border border-white/10 px-3 py-2 text-sm focus:outline-none focus:border-white/30"
                  />
                </div>
                <div>
                  <label className="block text-xs uppercase tracking-widest opacity-60 mb-1">Industry</label>
                  <input
                    name="industry"
                    type="text"
                    defaultValue={String((user as any)?.industry ?? '')}
                    placeholder="e.g. Fashion, Tech, Media"
                    className="w-full bg-white/5 border border-white/10 px-3 py-2 text-sm focus:outline-none focus:border-white/30"
                  />
                </div>
                <button
                  type="submit"
                  disabled={updateProfileMutation.isPending}
                  className="px-6 py-2 bg-white text-black text-xs font-bold uppercase tracking-widest disabled:opacity-50"
                >
                  {updateProfileMutation.isPending ? 'Saving…' : 'Save'}
                </button>
              </form>
            </section>
          )}
        </>
      )}
    </DashboardShell>
  )
}
