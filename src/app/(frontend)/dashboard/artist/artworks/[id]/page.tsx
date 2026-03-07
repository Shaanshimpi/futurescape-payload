'use client'

import React, { useState } from 'react'
import Link from 'next/link'
import { useParams, useRouter } from 'next/navigation'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useAuth } from '@/providers/Auth'
import { DashboardShell } from '@/components/futurescape/DashboardShell'
import { DeleteConfirmModal } from '@/components/futurescape/DeleteConfirmModal'
import { deleteArtwork, fetchArtworkById, updateArtwork } from '@/utilities/futurescapeApi'

export default function EditArtworkPage() {
  const { user } = useAuth()
  const params = useParams()
  const router = useRouter()
  const queryClient = useQueryClient()
  const id = (params as { id?: string })?.id

  const [error, setError] = useState<string | null>(null)
  const [showDeleteModal, setShowDeleteModal] = useState(false)

  const navLinks = [
    { label: 'Profile', href: '/dashboard/artist#profile' },
    { label: 'Artworks', href: '/dashboard/artist#artworks' },
    { label: 'Collaborations', href: '/dashboard/artist#collaborations' },
  ]

  const { data, isLoading } = useQuery({
    queryKey: ['artwork', id],
    queryFn: () => fetchArtworkById(id as string),
    enabled: Boolean(id),
  })

  const artwork = data?.ok ? data.doc : null
  const status = artwork ? String((artwork as any).status ?? '') : ''

  const saveMutation = useMutation({
    mutationFn: (payload: { id: string; data: Record<string, unknown> }) => updateArtwork(payload.id, payload.data),
    onSuccess: ({ ok }) => {
      if (!ok) {
        setError('Save failed.')
        return
      }
      queryClient.invalidateQueries({ queryKey: ['myArtworks', user?.id] })
      queryClient.invalidateQueries({ queryKey: ['artwork', id] })
      router.push('/dashboard/artist#artworks')
    },
    onError: () => setError('Save failed.'),
  })

  const deleteMutation = useMutation({
    mutationFn: (artworkId: string) => deleteArtwork(artworkId),
    onSuccess: ({ ok }) => {
      if (!ok) {
        setError('Delete failed.')
        return
      }
      queryClient.invalidateQueries({ queryKey: ['myArtworks', user?.id] })
      router.push('/dashboard/artist#artworks')
    },
    onError: () => setError('Delete failed.'),
  })

  const handleSave = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (!id) return
    const form = e.currentTarget
    const title = (form.querySelector('[name="title"]') as HTMLInputElement)?.value
    const description = (form.querySelector('[name="description"]') as HTMLTextAreaElement)?.value
    const visibility = (form.querySelector('[name="visibility"]') as HTMLSelectElement)?.value
    const nextStatus = (form.querySelector('[name="status"]') as HTMLSelectElement | null)?.value

    const payload: Record<string, unknown> = {
      title: title?.trim() ?? '',
      description: description ?? '',
      visibility: visibility ?? 'public',
    }

    // Artists can only move between draft/pending (and resubmit from rejected)
    if (nextStatus && ['draft', 'pending'].includes(nextStatus)) payload.status = nextStatus

    setError(null)
    saveMutation.mutate({ id: String(id), data: payload })
  }

  const handleDeleteConfirm = () => {
    if (!id) return
    setError(null)
    deleteMutation.mutate(String(id))
  }

  return (
    <DashboardShell title="Artist Dashboard" navLinks={navLinks}>
      <div className="max-w-2xl">
        <Link href="/dashboard/artist#artworks" className="text-xs uppercase tracking-widest opacity-70 hover:opacity-100 mb-4 inline-block">
          ← Back to Artworks
        </Link>
        <h2 className="text-sm font-bold uppercase tracking-widest opacity-80 mb-4">Edit artwork</h2>

        {isLoading ? <p className="text-sm opacity-60">Loading…</p> : null}
        {error ? <p className="text-sm text-red-400 mb-4">{error}</p> : null}

        {!isLoading && !artwork ? (
          <p className="text-sm opacity-60">Artwork not found (or you don’t have access).</p>
        ) : null}

        {artwork ? (
          <form key={String((artwork as any).id)} onSubmit={handleSave} className="space-y-4">
            <div>
              <label className="block text-xs uppercase tracking-widest opacity-60 mb-1">Title *</label>
              <input
                name="title"
                type="text"
                required
                defaultValue={String((artwork as any).title ?? '')}
                className="w-full bg-white/5 border border-white/10 px-3 py-2 text-sm focus:outline-none focus:border-white/30"
              />
            </div>
            <div>
              <label className="block text-xs uppercase tracking-widest opacity-60 mb-1">Description</label>
              <textarea
                name="description"
                rows={4}
                defaultValue={String((artwork as any).description ?? '')}
                className="w-full bg-white/5 border border-white/10 px-3 py-2 text-sm focus:outline-none focus:border-white/30"
              />
            </div>
            <div>
              <label className="block text-xs uppercase tracking-widest opacity-60 mb-1">Visibility</label>
              <select
                name="visibility"
                defaultValue={String((artwork as any).visibility ?? 'public')}
                className="w-full bg-white/5 border border-white/10 px-3 py-2 text-sm focus:outline-none focus:border-white/30"
              >
                <option value="public">Public</option>
                <option value="private">Private</option>
                <option value="unlisted">Unlisted</option>
              </select>
            </div>

            {status === 'approved' ? (
              <div className="text-xs opacity-60">
                Status: <span className="opacity-90">{status}</span> (approved items can’t be resubmitted from here)
              </div>
            ) : (
              <div>
                <label className="block text-xs uppercase tracking-widest opacity-60 mb-1">Status</label>
                <select
                  name="status"
                  defaultValue={status === 'pending' ? 'pending' : 'draft'}
                  className="w-full bg-white/5 border border-white/10 px-3 py-2 text-sm focus:outline-none focus:border-white/30"
                >
                  <option value="draft">Draft</option>
                  <option value="pending">Pending review</option>
                </select>
                {status === 'rejected' && (artwork as any).rejectionReason ? (
                  <p className="mt-2 text-xs text-red-300/90">Rejected reason: {String((artwork as any).rejectionReason)}</p>
                ) : null}
              </div>
            )}

            <div className="flex items-center gap-3 pt-2">
              <button
                type="submit"
                disabled={saveMutation.isPending}
                className="px-6 py-2 bg-white text-black text-xs font-bold uppercase tracking-widest disabled:opacity-50"
              >
                {saveMutation.isPending ? 'Saving…' : 'Save'}
              </button>
              <button
                type="button"
                onClick={() => setShowDeleteModal(true)}
                className="px-4 py-2 text-xs uppercase tracking-widest border border-red-500/40 text-red-200 hover:bg-red-500/10"
              >
                Delete
              </button>
            </div>

            <DeleteConfirmModal
              open={showDeleteModal}
              onClose={() => setShowDeleteModal(false)}
              onConfirm={handleDeleteConfirm}
              title="Delete artwork?"
              body="This cannot be undone. The artwork will be permanently removed."
              requireText="delete"
              confirmLabel="Permanently delete"
              isDeleting={deleteMutation.isPending}
            />
          </form>
        ) : null}
      </div>
    </DashboardShell>
  )
}

