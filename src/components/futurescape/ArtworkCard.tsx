'use client'

import React from 'react'
import Link from 'next/link'

type MediaLike = { url?: string | null; sizes?: Record<string, { url?: string | null }> } | number | null

function getImageUrl(media: MediaLike): string {
  if (!media || typeof media === 'number') return ''
  const m = media as { url?: string; sizes?: { medium?: { url?: string }; large?: { url?: string } } }
  return m.url || m.sizes?.medium?.url || m.sizes?.large?.url || ''
}

export type ArtworkCardArtwork = {
  id: string | number
  title?: string | null
  description?: string | null
  image?: MediaLike
  status?: string | null
  visibility?: string | null
  rejectionReason?: string | null
  [key: string]: unknown
}

type ArtworkCardProps = {
  artwork: ArtworkCardArtwork
  /** Compact layout for dashboard list (thumbnail + title + badges + actions) */
  compact?: boolean
  /** Show Edit, Submit, visibility toggle, Delete (for dashboard) */
  showActions?: boolean
  onStatusChange?: (id: string | number, data: Record<string, unknown>) => void
  onDeleteClick?: (artwork: ArtworkCardArtwork) => void
  isUpdating?: boolean
}

export function ArtworkCard({
  artwork,
  compact = false,
  showActions = false,
  onStatusChange,
  onDeleteClick,
  isUpdating = false,
}: ArtworkCardProps) {
  const id = artwork.id
  const title = String(artwork.title ?? '')
  const status = String(artwork.status ?? '')
  const visibility = String(artwork.visibility ?? 'public')
  const imageUrl = getImageUrl(artwork.image as MediaLike)

  const statusBadgeClass = {
    draft: 'bg-zinc-500/30 text-zinc-300 border-zinc-500/50',
    pending: 'bg-amber-500/25 text-amber-200 border-amber-500/50',
    approved: 'bg-emerald-500/25 text-emerald-200 border-emerald-500/50',
    rejected: 'bg-red-500/25 text-red-200 border-red-500/50',
  }[status] ?? 'bg-white/10 text-white/80 border-white/20'
  const visibilityBadgeClass = {
    public: 'bg-emerald-500/25 text-emerald-200 border-emerald-500/50',
    private: 'bg-zinc-500/30 text-zinc-300 border-zinc-500/50',
    unlisted: 'bg-sky-500/25 text-sky-200 border-sky-500/50',
  }[visibility] ?? 'bg-white/10 text-white/70 border-white/20'

  if (compact) {
    return (
      <li className="py-3 border-b border-white/10 flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-3 min-w-0 flex-1">
          {imageUrl ? (
            <div className="w-14 h-14 shrink-0 rounded overflow-hidden bg-white/5 border border-white/10">
              <img src={imageUrl} alt="" className="w-full h-full object-cover" />
            </div>
          ) : (
            <div className="w-14 h-14 shrink-0 rounded bg-white/5 border border-white/10 flex items-center justify-center text-xs opacity-50">
              No image
            </div>
          )}
          <div className="min-w-0">
            <p className="text-sm font-medium truncate">{title || 'Untitled'}</p>
            <div className="flex flex-wrap gap-2 mt-1">
              <span className={`text-[10px] uppercase tracking-wider px-2 py-0.5 rounded border ${statusBadgeClass}`}>
                {status}
              </span>
              <span className={`text-[10px] uppercase tracking-wider px-2 py-0.5 rounded border ${visibilityBadgeClass}`}>
                {visibility}
              </span>
            </div>
            {status === 'rejected' && artwork.rejectionReason && (
              <p className="text-xs text-red-300/90 mt-1 line-clamp-1" title={String(artwork.rejectionReason)}>
                {String(artwork.rejectionReason)}
              </p>
            )}
          </div>
        </div>
        {showActions && (
          <div className="flex items-center gap-2 shrink-0">
            <Link
              href={`/dashboard/artist/artworks/${id}`}
              className="px-3 py-1 text-xs border border-white/20 hover:bg-white/10 uppercase"
            >
              Edit
            </Link>
            {(status === 'draft' || status === 'rejected') && (
              <button
                type="button"
                onClick={() => onStatusChange?.(id, { status: 'pending' })}
                disabled={isUpdating}
                className="px-3 py-1 text-xs bg-white text-black hover:bg-white/90 uppercase disabled:opacity-50"
              >
                Submit
              </button>
            )}
            {visibility === 'public' ? (
              <button
                type="button"
                onClick={() => onStatusChange?.(id, { visibility: 'private' })}
                disabled={isUpdating}
                className="px-3 py-1 text-xs bg-white/10 hover:bg-white/15 uppercase disabled:opacity-50"
              >
                Make private
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onStatusChange?.(id, { visibility: 'public' })}
                disabled={isUpdating}
                className="px-3 py-1 text-xs bg-white/10 hover:bg-white/15 uppercase disabled:opacity-50"
              >
                Make public
              </button>
            )}
            {onDeleteClick && (
              <button
                type="button"
                onClick={() => onDeleteClick(artwork)}
                className="px-3 py-1 text-xs border border-red-500/40 text-red-200 hover:bg-red-500/10 uppercase"
              >
                Delete
              </button>
            )}
          </div>
        )}
      </li>
    )
  }

  // Full card (e.g. for gallery grid) — simple presentational block
  return (
    <div className="group relative overflow-hidden bg-white/5 border border-white/10">
      {imageUrl ? (
        <img src={imageUrl} alt="" className="w-full aspect-4/5 object-cover" />
      ) : (
        <div className="w-full aspect-4/5 bg-white/5 flex items-center justify-center text-sm opacity-50">
          No image
        </div>
      )}
      <div className="p-3">
        <p className="text-sm font-medium truncate">{title || 'Untitled'}</p>
        <div className="flex flex-wrap gap-1.5 mt-1">
          <span className={`text-[10px] uppercase tracking-wider px-2 py-0.5 rounded border ${statusBadgeClass}`}>
            {status}
          </span>
          <span className={`text-[10px] uppercase tracking-wider px-2 py-0.5 rounded border ${visibilityBadgeClass}`}>
            {visibility}
          </span>
        </div>
      </div>
    </div>
  )
}
