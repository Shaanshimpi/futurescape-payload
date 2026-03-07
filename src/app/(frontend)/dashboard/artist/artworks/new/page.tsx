'use client'

import React, { useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { useQueryClient } from '@tanstack/react-query'
import { useAuth } from '@/providers/Auth'
import { DashboardShell } from '@/components/futurescape/DashboardShell'

const getApiBase = () => (typeof window !== 'undefined' ? '' : process.env.NEXT_PUBLIC_SERVER_URL || '')

export default function NewArtworkPage() {
  const { user } = useAuth()
  const router = useRouter()
  const queryClient = useQueryClient()
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (!user?.id) return
    const form = e.currentTarget
    const title = (form.querySelector('[name="title"]') as HTMLInputElement)?.value
    const description = (form.querySelector('[name="description"]') as HTMLTextAreaElement)?.value
    const status = (form.querySelector('[name="status"]') as HTMLSelectElement)?.value
    const visibility = (form.querySelector('[name="visibility"]') as HTMLSelectElement)?.value
    const fileInput = form.querySelector('[name="image"]') as HTMLInputElement
    const file = fileInput?.files?.[0]
    if (!title?.trim()) {
      setError('Title is required.')
      return
    }
    if (!file) {
      setError('Image is required.')
      return
    }
    setSaving(true)
    setError(null)

    try {
      // 1) Upload file to Media
      const mediaFd = new FormData()
      mediaFd.set('file', file)
      mediaFd.set('alt', title.trim())

      const mediaRes = await fetch(`${getApiBase()}/api/media`, {
        method: 'POST',
        credentials: 'include',
        body: mediaFd,
      })
      const mediaData = await mediaRes.json().catch(() => ({}))
      if (!mediaRes.ok) {
        setError((mediaData.errors?.[0]?.message as string) || mediaData.message || 'Image upload failed.')
        return
      }

      const mediaId = mediaData?.doc?.id ?? mediaData?.id
      if (!mediaId) {
        setError('Image upload failed (missing media id).')
        return
      }

      // 2) Create artwork referencing the uploaded media id
      const res = await fetch(`${getApiBase()}/api/artworks`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: title.trim(),
          description: description ?? '',
          status: status ?? 'draft',
          visibility: visibility ?? 'public',
          image: mediaId,
        }),
      })
      const data = await res.json().catch(() => ({}))
      if (res.ok) {
        await queryClient.invalidateQueries({ queryKey: ['myArtworks', user.id] })
        router.push('/dashboard/artist#artworks')
        return
      }
      setError((data.errors?.[0]?.message as string) || data.message || 'Create failed.')
    } catch {
      setError('Request failed.')
    } finally {
      setSaving(false)
    }
  }

  const navLinks = [
    { label: 'Profile', href: '/dashboard/artist#profile' },
    { label: 'Artworks', href: '/dashboard/artist#artworks' },
    { label: 'Collaborations', href: '/dashboard/artist#collaborations' },
  ]

  return (
    <DashboardShell title="Artist Dashboard" navLinks={navLinks}>
      <div className="max-w-xl">
        <Link href="/dashboard/artist#artworks" className="text-xs uppercase tracking-widest opacity-70 hover:opacity-100 mb-4 inline-block">
          ← Back to Artworks
        </Link>
        <h2 className="text-sm font-bold uppercase tracking-widest opacity-80 mb-4">New artwork</h2>
        {error && <p className="text-sm text-red-400 mb-4">{error}</p>}
        <form onSubmit={handleSubmit} className="space-y-4">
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
            <label className="block text-xs uppercase tracking-widest opacity-60 mb-1">Image *</label>
            <input name="image" type="file" accept="image/*" required className="text-sm" />
          </div>
          <div>
            <label className="block text-xs uppercase tracking-widest opacity-60 mb-1">Status</label>
            <select
              name="status"
              className="w-full bg-white/5 border border-white/10 px-3 py-2 text-sm focus:outline-none focus:border-white/30"
            >
              <option value="draft">Draft</option>
              <option value="pending">Pending review</option>
            </select>
          </div>
          <div>
            <label className="block text-xs uppercase tracking-widest opacity-60 mb-1">Visibility</label>
            <select
              name="visibility"
              defaultValue="public"
              className="w-full bg-white/5 border border-white/10 px-3 py-2 text-sm focus:outline-none focus:border-white/30"
            >
              <option value="public">Public</option>
              <option value="private">Private</option>
              <option value="unlisted">Unlisted</option>
            </select>
          </div>
          <button
            type="submit"
            disabled={saving}
            className="px-6 py-2 bg-white text-black text-xs font-bold uppercase tracking-widest disabled:opacity-50"
          >
            {saving ? 'Creating…' : 'Create'}
          </button>
        </form>
      </div>
    </DashboardShell>
  )
}
