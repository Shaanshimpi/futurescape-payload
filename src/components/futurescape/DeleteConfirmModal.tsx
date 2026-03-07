'use client'

import React, { useState, useEffect } from 'react'

const CONFIRM_WORD = 'delete'

type DeleteConfirmModalProps = {
  open: boolean
  onClose: () => void
  onConfirm: () => void
  title?: string
  body?: string
  /** Text user must type to enable confirm (e.g. "delete"). Case-insensitive. */
  requireText?: string
  confirmLabel?: string
  isDeleting?: boolean
}

export function DeleteConfirmModal({
  open,
  onClose,
  onConfirm,
  title = 'Delete?',
  body = 'This action cannot be undone.',
  requireText = CONFIRM_WORD,
  confirmLabel = 'Permanently delete',
  isDeleting = false,
}: DeleteConfirmModalProps) {
  const [typed, setTyped] = useState('')
  const canConfirm = typed.trim().toLowerCase() === requireText.toLowerCase()

  useEffect(() => {
    if (!open) setTyped('')
  }, [open])

  if (!open) return null

  return (
    <div
      className="fixed inset-0 z-100 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <div
        className="bg-[#1a1a1a] border border-white/10 text-white max-w-md w-full p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <h3 className="text-sm font-bold uppercase tracking-widest opacity-90 mb-2">{title}</h3>
        <p className="text-sm opacity-70 mb-4">{body}</p>
        <p className="text-xs uppercase tracking-wider opacity-60 mb-2">
          Type <strong className="text-white/90 font-mono">&quot;{requireText}&quot;</strong> to confirm
        </p>
        <input
          type="text"
          value={typed}
          onChange={(e) => setTyped(e.target.value)}
          placeholder={requireText}
          className="w-full bg-white/5 border border-white/10 px-3 py-2 text-sm focus:outline-none focus:border-white/30 mb-4 font-mono"
          autoFocus
          data-testid="delete-confirm-input"
        />
        <div className="flex gap-3 justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs uppercase tracking-widest opacity-70 hover:opacity-100 transition-opacity"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => canConfirm && onConfirm()}
            disabled={!canConfirm || isDeleting}
            className="px-4 py-2 text-xs font-bold uppercase tracking-widest bg-red-600/80 hover:bg-red-500 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          >
            {isDeleting ? 'Deleting…' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  )
}
