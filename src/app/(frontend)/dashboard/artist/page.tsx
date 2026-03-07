'use client'

import React, { useEffect, useMemo, useState, useRef } from 'react'
import Link from 'next/link'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useAuth } from '@/providers/Auth'
import { DashboardShell } from '@/components/futurescape/DashboardShell'
import { ArtworkCard } from '@/components/futurescape/ArtworkCard'
import type { ArtworkCardArtwork } from '@/components/futurescape/ArtworkCard'
import { DeleteConfirmModal } from '@/components/futurescape/DeleteConfirmModal'
import {
  createArtistProfile,
  fetchMyArtistProfile,
  updateArtistProfile,
  fetchMyArtworks,
  fetchCollaborationsAsArtist,
  updateCollaboration,
  updateArtwork,
  deleteArtwork,
  fetchAccessMatrix,
  canFromEntries,
} from '@/utilities/futurescapeApi'

const getApiBase = () => (typeof window !== 'undefined' ? '' : process.env.NEXT_PUBLIC_SERVER_URL || '')

type Tab = 'profile' | 'artworks' | 'collaborations'

type SocialLink = { platform?: string; url?: string }

export default function DashboardArtistPage() {
  const { user } = useAuth()
  const queryClient = useQueryClient()
  const [tab, setTab] = useState<Tab>('profile')
  const [message, setMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(null)
  const [artworkToDelete, setArtworkToDelete] = useState<ArtworkCardArtwork | null>(null)
  const [socialLinks, setSocialLinks] = useState<SocialLink[]>([{ platform: '', url: '' }])
  const avatarInputRef = useRef<HTMLInputElement>(null)

  const { data: profileData, isLoading: profileLoading } = useQuery({
    queryKey: ['myArtistProfile', user?.id],
    queryFn: () => fetchMyArtistProfile(user!.id),
    enabled: Boolean(user?.id),
  })
  const { data: artworksData, isLoading: artworksLoading } = useQuery({
    queryKey: ['myArtworks', user?.id],
    queryFn: () => fetchMyArtworks(user!.id),
    enabled: Boolean(user?.id),
  })
  const { data: collabsData, isLoading: collabsLoading } = useQuery({
    queryKey: ['collabsArtist', user?.id],
    queryFn: () => fetchCollaborationsAsArtist(user!.id),
    enabled: Boolean(user?.id),
  })

  const { data: matrixRes } = useQuery({
    queryKey: ['accessMatrix'],
    queryFn: fetchAccessMatrix,
    enabled: Boolean(user?.id),
  })

  const profile = profileData?.ok && profileData.profile ? profileData.profile : null
  const artworks = artworksData?.ok && artworksData.docs ? artworksData.docs : []
  const collaborations = collabsData?.ok && collabsData.docs ? collabsData.docs : []
  const accessMatrixEntries = useMemo(
    () => (matrixRes?.ok && matrixRes?.doc?.entries ? matrixRes.doc.entries : []),
    [matrixRes],
  )
  const canCreateArtwork = canFromEntries(accessMatrixEntries, 'artist', 'artworks', 'create')
  const canUpdateCollaboration = canFromEntries(accessMatrixEntries, 'artist', 'collaborations', 'update')
  const loading = profileLoading || artworksLoading || collabsLoading

  useEffect(() => {
    if (profile && Array.isArray((profile as any).socialLinks)) {
      setSocialLinks((profile as any).socialLinks.length ? (profile as any).socialLinks : [{ platform: '', url: '' }])
    } else if (profile && !(profile as any).socialLinks) {
      setSocialLinks([{ platform: '', url: '' }])
    }
  }, [profile])

  const displayName =
    (profile && typeof profile.title === 'string' && String(profile.title).trim()
      ? String(profile.title)
      : user?.name || user?.email || '') || undefined

  const avatarUrl =
    profile?.avatar && typeof profile.avatar === 'object' && (profile.avatar as { url?: string }).url
      ? (profile.avatar as { url: string }).url
      : null

  const createProfileMutation = useMutation({
    mutationFn: (data: Record<string, unknown>) => createArtistProfile(data),
    onSuccess: ({ ok }) => {
      if (!ok) {
        setMessage({ type: 'err', text: 'Create failed.' })
        return
      }
      queryClient.invalidateQueries({ queryKey: ['myArtistProfile', user?.id] })
      setMessage({ type: 'ok', text: 'Profile created.' })
    },
    onError: () => setMessage({ type: 'err', text: 'Create failed.' }),
  })

  const updateProfileMutation = useMutation({
    mutationFn: ({ profileId, data }: { profileId: string; data: Record<string, unknown> }) =>
      updateArtistProfile(profileId, data),
    onSuccess: (_, { profileId }) => {
      queryClient.invalidateQueries({ queryKey: ['myArtistProfile', user?.id] })
      setMessage({ type: 'ok', text: 'Profile saved.' })
    },
    onError: () => setMessage({ type: 'err', text: 'Save failed.' }),
  })

  const updateArtworkMutation = useMutation({
    mutationFn: ({ id, data }: { id: string | number; data: Record<string, unknown> }) => updateArtwork(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['myArtworks', user?.id] })
    },
  })

  const updateCollabMutation = useMutation({
    mutationFn: ({ collabId, status }: { collabId: string | number; status: string }) =>
      updateCollaboration(collabId, { status }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['collabsArtist', user?.id] })
    },
  })

  const deleteArtworkMutation = useMutation({
    mutationFn: (artworkId: string | number) => deleteArtwork(artworkId),
    onSuccess: ({ ok }) => {
      if (ok) {
        queryClient.invalidateQueries({ queryKey: ['myArtworks', user?.id] })
        setArtworkToDelete(null)
      } else {
        setMessage({ type: 'err', text: 'Delete failed.' })
      }
    },
    onError: () => setMessage({ type: 'err', text: 'Delete failed.' }),
  })

  const handleSaveProfile = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (!profile?.id) return
    setMessage(null)
    const form = e.currentTarget
    const data: Record<string, unknown> = {
      bio: (form.querySelector('[name="bio"]') as HTMLTextAreaElement)?.value,
      location: (form.querySelector('[name="location"]') as HTMLInputElement)?.value,
      title: (form.querySelector('[name="title"]') as HTMLInputElement)?.value,
      website: (form.querySelector('[name="website"]') as HTMLInputElement)?.value || undefined,
      availability: (form.querySelector('[name="availability"]') as HTMLSelectElement)?.value || undefined,
      socialLinks: socialLinks.filter((l) => (l.platform ?? '').trim() || (l.url ?? '').trim()).map((l) => ({ platform: (l.platform ?? '').trim(), url: (l.url ?? '').trim() })),
    }
    const file = avatarInputRef.current?.files?.[0]
    if (file) {
      try {
        const fd = new FormData()
        fd.set('file', file)
        fd.set('alt', 'Avatar')
        const res = await fetch(`${getApiBase()}/api/media`, { method: 'POST', credentials: 'include', body: fd })
        const json = await res.json().catch(() => ({}))
        const mediaId = json?.doc?.id ?? json?.id
        if (mediaId) data.avatar = mediaId
      } catch {
        setMessage({ type: 'err', text: 'Avatar upload failed.' })
        return
      }
    }
    updateProfileMutation.mutate({ profileId: String(profile.id), data })
  }

  const handleCreateProfile = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (!user?.id) return
    setMessage(null)
    const form = e.currentTarget
    const data: Record<string, unknown> = {
      user: user.id,
      bio: (form.querySelector('[name="bio"]') as HTMLTextAreaElement)?.value,
      location: (form.querySelector('[name="location"]') as HTMLInputElement)?.value,
      title: (form.querySelector('[name="title"]') as HTMLInputElement)?.value,
      website: (form.querySelector('[name="website"]') as HTMLInputElement)?.value || undefined,
      availability: (form.querySelector('[name="availability"]') as HTMLSelectElement)?.value || undefined,
      socialLinks: socialLinks.filter((l) => (l.platform ?? '').trim() || (l.url ?? '').trim()).map((l) => ({ platform: (l.platform ?? '').trim(), url: (l.url ?? '').trim() })),
    }
    const file = avatarInputRef.current?.files?.[0]
    if (file) {
      try {
        const fd = new FormData()
        fd.set('file', file)
        fd.set('alt', 'Avatar')
        const res = await fetch(`${getApiBase()}/api/media`, { method: 'POST', credentials: 'include', body: fd })
        const json = await res.json().catch(() => ({}))
        const mediaId = json?.doc?.id ?? json?.id
        if (mediaId) data.avatar = mediaId
      } catch {
        setMessage({ type: 'err', text: 'Avatar upload failed.' })
        return
      }
    }
    createProfileMutation.mutate(data)
  }

  const handleCollaborationStatus = (collabId: string | number, status: string) => {
    updateCollabMutation.mutate({ collabId, status })
  }

  const handleArtworkUpdate = (id: string | number, data: Record<string, unknown>) => {
    updateArtworkMutation.mutate({ id, data })
  }

  useEffect(() => {
    const hash = typeof window !== 'undefined' ? window.location.hash.slice(1) : ''
    if (hash === 'artworks' || hash === 'collaborations' || hash === 'profile') setTab(hash)
  }, [])

  const extraHeader = (
    <Link href="/dashboard/messages" className="text-xs uppercase tracking-widest opacity-70 hover:opacity-100 transition-opacity">
      Messages
    </Link>
  )

  return (
    <DashboardShell title="Artist Dashboard" userLabel={displayName} extraHeader={extraHeader} avatarUrl={avatarUrl}>
      {loading ? (
        <p className="text-sm opacity-60">Loading…</p>
      ) : (
        <>
          <div className="flex gap-4 mb-6">
            {(['profile', 'artworks', 'collaborations'] as const).map((t) => (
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

          {tab === 'profile' && (
            <section className="max-w-2xl">
              <h2 className="text-sm font-bold uppercase tracking-widest opacity-80 mb-4">Profile</h2>
              {message && (
                <p className={`mb-4 text-sm ${message.type === 'ok' ? 'text-green-400' : 'text-red-400'}`}>
                  {message.text}
                </p>
              )}
              {profile ? (
                <form onSubmit={handleSaveProfile} className="space-y-4">
                  <div>
                    <label className="block text-xs uppercase tracking-widest opacity-60 mb-1">Avatar</label>
                    {profile.avatar && typeof profile.avatar === 'object' && (profile.avatar as { url?: string }).url ? (
                      <div className="mb-2">
                        <img
                          src={String((profile.avatar as { url: string }).url)}
                          alt=""
                          className="w-16 h-16 rounded-full object-cover border border-white/10"
                        />
                      </div>
                    ) : null}
                    <input
                      ref={avatarInputRef}
                      name="avatar"
                      type="file"
                      accept="image/*"
                      className="text-sm text-white/80 file:mr-2 file:py-1 file:px-3 file:rounded file:border-0 file:bg-white file:text-black file:text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs uppercase tracking-widest opacity-60 mb-1">Display name</label>
                    <input
                      name="title"
                      type="text"
                      defaultValue={String(profile.title ?? '')}
                      className="w-full bg-white/5 border border-white/10 px-3 py-2 text-sm focus:outline-none focus:border-white/30"
                    />
                  </div>
                  <div>
                    <label className="block text-xs uppercase tracking-widest opacity-60 mb-1">Bio</label>
                    <textarea
                      name="bio"
                      defaultValue={String(profile.bio ?? '')}
                      rows={4}
                      className="w-full bg-white/5 border border-white/10 px-3 py-2 text-sm focus:outline-none focus:border-white/30"
                    />
                  </div>
                  <div>
                    <label className="block text-xs uppercase tracking-widest opacity-60 mb-1">Location</label>
                    <input
                      name="location"
                      type="text"
                      defaultValue={String(profile.location ?? '')}
                      className="w-full bg-white/5 border border-white/10 px-3 py-2 text-sm focus:outline-none focus:border-white/30"
                    />
                  </div>
                  <div>
                    <label className="block text-xs uppercase tracking-widest opacity-60 mb-1">Website</label>
                    <input
                      name="website"
                      type="url"
                      defaultValue={String((profile as any).website ?? '')}
                      placeholder="https://"
                      className="w-full bg-white/5 border border-white/10 px-3 py-2 text-sm focus:outline-none focus:border-white/30"
                    />
                  </div>
                  <div>
                    <label className="block text-xs uppercase tracking-widest opacity-60 mb-1">Availability</label>
                    <select
                      name="availability"
                      defaultValue={String((profile as any).availability ?? '')}
                      className="w-full bg-white/5 border border-white/10 px-3 py-2 text-sm focus:outline-none focus:border-white/30"
                    >
                      <option value="">—</option>
                      <option value="available">Available</option>
                      <option value="busy">Busy</option>
                      <option value="unavailable">Unavailable</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs uppercase tracking-widest opacity-60 mb-2">Social links</label>
                    {socialLinks.map((link, i) => (
                      <div key={i} className="flex gap-2 mb-2">
                        <input
                          type="text"
                          placeholder="Platform (e.g. Instagram)"
                          value={link.platform ?? ''}
                          onChange={(e) => {
                            const next = [...socialLinks]
                            next[i] = { ...next[i], platform: e.target.value }
                            setSocialLinks(next)
                          }}
                          className="flex-1 bg-white/5 border border-white/10 px-3 py-2 text-sm focus:outline-none focus:border-white/30"
                        />
                        <input
                          type="url"
                          placeholder="URL"
                          value={link.url ?? ''}
                          onChange={(e) => {
                            const next = [...socialLinks]
                            next[i] = { ...next[i], url: e.target.value }
                            setSocialLinks(next)
                          }}
                          className="flex-1 bg-white/5 border border-white/10 px-3 py-2 text-sm focus:outline-none focus:border-white/30"
                        />
                        <button
                          type="button"
                          onClick={() => setSocialLinks(socialLinks.filter((_, j) => j !== i))}
                          className="px-2 text-xs opacity-70 hover:opacity-100"
                        >
                          Remove
                        </button>
                      </div>
                    ))}
                    <button
                      type="button"
                      onClick={() => setSocialLinks([...socialLinks, { platform: '', url: '' }])}
                      className="text-xs uppercase tracking-widest opacity-70 hover:opacity-100"
                    >
                      + Add link
                    </button>
                  </div>
                  <button
                    type="submit"
                    disabled={updateProfileMutation.isPending}
                    className="px-6 py-2 bg-white text-black text-xs font-bold uppercase tracking-widest disabled:opacity-50"
                  >
                    {updateProfileMutation.isPending ? 'Saving…' : 'Save'}
                  </button>
                </form>
              ) : (
                <form onSubmit={handleCreateProfile} className="space-y-4">
                  <p className="text-sm opacity-70">
                    You don’t have an artist profile yet. Create one here (no Payload Admin required).
                  </p>
                  <div>
                    <label className="block text-xs uppercase tracking-widest opacity-60 mb-1">Avatar</label>
                    <input
                      ref={avatarInputRef}
                      name="avatar"
                      type="file"
                      accept="image/*"
                      className="text-sm text-white/80 file:mr-2 file:py-1 file:px-3 file:rounded file:border-0 file:bg-white file:text-black file:text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs uppercase tracking-widest opacity-60 mb-1">Display name</label>
                    <input
                      name="title"
                      type="text"
                      defaultValue={String(user?.name ?? '')}
                      className="w-full bg-white/5 border border-white/10 px-3 py-2 text-sm focus:outline-none focus:border-white/30"
                    />
                  </div>
                  <div>
                    <label className="block text-xs uppercase tracking-widest opacity-60 mb-1">Bio</label>
                    <textarea
                      name="bio"
                      rows={4}
                      className="w-full bg-white/5 border border-white/10 px-3 py-2 text-sm focus:outline-none focus:border-white/30"
                    />
                  </div>
                  <div>
                    <label className="block text-xs uppercase tracking-widest opacity-60 mb-1">Location</label>
                    <input
                      name="location"
                      type="text"
                      className="w-full bg-white/5 border border-white/10 px-3 py-2 text-sm focus:outline-none focus:border-white/30"
                    />
                  </div>
                  <div>
                    <label className="block text-xs uppercase tracking-widest opacity-60 mb-1">Website</label>
                    <input
                      name="website"
                      type="url"
                      placeholder="https://"
                      className="w-full bg-white/5 border border-white/10 px-3 py-2 text-sm focus:outline-none focus:border-white/30"
                    />
                  </div>
                  <div>
                    <label className="block text-xs uppercase tracking-widest opacity-60 mb-1">Availability</label>
                    <select
                      name="availability"
                      defaultValue=""
                      className="w-full bg-white/5 border border-white/10 px-3 py-2 text-sm focus:outline-none focus:border-white/30"
                    >
                      <option value="">—</option>
                      <option value="available">Available</option>
                      <option value="busy">Busy</option>
                      <option value="unavailable">Unavailable</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs uppercase tracking-widest opacity-60 mb-2">Social links</label>
                    {socialLinks.map((link, i) => (
                      <div key={i} className="flex gap-2 mb-2">
                        <input
                          type="text"
                          placeholder="Platform (e.g. Instagram)"
                          value={link.platform ?? ''}
                          onChange={(e) => {
                            const next = [...socialLinks]
                            next[i] = { ...next[i], platform: e.target.value }
                            setSocialLinks(next)
                          }}
                          className="flex-1 bg-white/5 border border-white/10 px-3 py-2 text-sm focus:outline-none focus:border-white/30"
                        />
                        <input
                          type="url"
                          placeholder="URL"
                          value={link.url ?? ''}
                          onChange={(e) => {
                            const next = [...socialLinks]
                            next[i] = { ...next[i], url: e.target.value }
                            setSocialLinks(next)
                          }}
                          className="flex-1 bg-white/5 border border-white/10 px-3 py-2 text-sm focus:outline-none focus:border-white/30"
                        />
                        <button
                          type="button"
                          onClick={() => setSocialLinks(socialLinks.filter((_, j) => j !== i))}
                          className="px-2 text-xs opacity-70 hover:opacity-100"
                        >
                          Remove
                        </button>
                      </div>
                    ))}
                    <button
                      type="button"
                      onClick={() => setSocialLinks([...socialLinks, { platform: '', url: '' }])}
                      className="text-xs uppercase tracking-widest opacity-70 hover:opacity-100"
                    >
                      + Add link
                    </button>
                  </div>
                  <button
                    type="submit"
                    disabled={createProfileMutation.isPending}
                    className="px-6 py-2 bg-white text-black text-xs font-bold uppercase tracking-widest disabled:opacity-50"
                  >
                    {createProfileMutation.isPending ? 'Creating…' : 'Create profile'}
                  </button>
                </form>
              )}
            </section>
          )}

          {tab === 'artworks' && (
            <section>
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-sm font-bold uppercase tracking-widest opacity-80">My artworks</h2>
                {canCreateArtwork ? (
                  <Link
                    href="/dashboard/artist/artworks/new"
                    className="px-4 py-2 bg-white text-black text-xs font-bold uppercase tracking-widest hover:bg-white/90 transition-colors"
                  >
                    New artwork
                  </Link>
                ) : (
                  <span className="text-xs uppercase tracking-widest opacity-40">New artwork (disabled)</span>
                )}
              </div>
              {artworks.length === 0 ? (
                <p className="text-sm opacity-60">No artworks yet.</p>
              ) : (
                <ul className="space-y-0 divide-y divide-white/10">
                  {artworks.map((aw) => (
                    <ArtworkCard
                      key={String(aw.id)}
                      artwork={aw as ArtworkCardArtwork}
                      compact
                      showActions
                      onStatusChange={handleArtworkUpdate}
                      onDeleteClick={setArtworkToDelete}
                      isUpdating={updateArtworkMutation.isPending}
                    />
                  ))}
                </ul>
              )}
            </section>
          )}

          {tab === 'collaborations' && (
            <section>
              <h2 className="text-sm font-bold uppercase tracking-widest opacity-80 mb-4">Collaboration requests</h2>
              {collaborations.length === 0 ? (
                <p className="text-sm opacity-60">No collaboration requests.</p>
              ) : (
                <ul className="space-y-4">
                  {collaborations.map((c) => (
                    <li key={String(c.id)} className="border border-white/10 p-4 flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="font-medium">{String(c.title)}</p>
                        <p className="text-xs opacity-60 mt-1">Status: {String(c.status)}</p>
                        {(c.status === 'submitted' || c.status === 'draft') && canUpdateCollaboration && (
                          <div className="flex gap-2 mt-3">
                            <button
                              type="button"
                              onClick={() => handleCollaborationStatus(c.id as string, 'accepted')}
                              disabled={updateCollabMutation.isPending}
                              className="px-3 py-1 text-xs bg-green-600 hover:bg-green-500 uppercase disabled:opacity-50"
                            >
                              Accept
                            </button>
                            <button
                              type="button"
                              onClick={() => handleCollaborationStatus(c.id as string, 'cancelled')}
                              disabled={updateCollabMutation.isPending}
                              className="px-3 py-1 text-xs bg-red-600/80 hover:bg-red-500 uppercase disabled:opacity-50"
                            >
                              Decline
                            </button>
                          </div>
                        )}
                      </div>
                      <Link
                        href={`/dashboard/messages?collaboration=${c.id}`}
                        className="text-xs uppercase tracking-widest opacity-70 hover:opacity-100"
                      >
                        Message
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )}

          <DeleteConfirmModal
            open={Boolean(artworkToDelete)}
            onClose={() => setArtworkToDelete(null)}
            onConfirm={() => artworkToDelete && deleteArtworkMutation.mutate(artworkToDelete.id)}
            title="Delete artwork?"
            body="This cannot be undone. The artwork will be permanently removed."
            requireText="delete"
            confirmLabel="Permanently delete"
            isDeleting={deleteArtworkMutation.isPending}
          />
        </>
      )}
    </DashboardShell>
  )
}
