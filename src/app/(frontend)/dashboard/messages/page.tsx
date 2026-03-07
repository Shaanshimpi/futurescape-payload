'use client'

import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import { DashboardShell } from '@/components/futurescape/DashboardShell'
import { useAuth } from '@/providers/Auth'
import { fetchThreadsForUser, fetchMessagesForThread, createMessage } from '@/utilities/futurescapeApi'

type Thread = Record<string, any>
type Message = Record<string, any>

export default function DashboardMessagesPage() {
  const { user } = useAuth()
  const searchParams = useSearchParams()
  const collaborationId = searchParams?.get('collaboration') ?? null
  const [threads, setThreads] = useState<Thread[]>([])
  const [selectedThreadId, setSelectedThreadId] = useState<string | null>(null)
  const [messages, setMessages] = useState<Message[]>([])
  const [loadingThreads, setLoadingThreads] = useState(true)
  const [loadingMessages, setLoadingMessages] = useState(false)
  const [sending, setSending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const loadThreads = useCallback(
    async (options?: { selectFirst?: boolean; collaborationId?: string | null }) => {
      if (!user?.id) return
      setLoadingThreads(true)
      const { ok, docs } = await fetchThreadsForUser(user.id)
      if (ok) {
        setThreads(docs)
        const collabId = options?.collaborationId ?? collaborationId
        if (collabId && docs.length > 0) {
          const thread = docs.find((t) => {
            const c = t.collaboration
            const id = c != null && typeof c === 'object' && 'id' in c ? (c as { id: number }).id : c
            return String(id) === String(collabId)
          })
          if (thread) setSelectedThreadId(String(thread.id))
          else if (options?.selectFirst) setSelectedThreadId(String(docs[0].id))
        } else if (options?.selectFirst && !selectedThreadId && docs.length > 0) {
          setSelectedThreadId(String(docs[0].id))
        }
      }
      setLoadingThreads(false)
    },
    [user?.id, selectedThreadId, collaborationId],
  )

  const loadMessages = useCallback(async (threadId: string | number) => {
    setLoadingMessages(true)
    const { ok, docs } = await fetchMessagesForThread(threadId)
    if (ok) {
      // reverse so oldest is first
      setMessages(docs.slice().reverse())
    }
    setLoadingMessages(false)
  }, [])

  useEffect(() => {
    if (!user?.id) return
    loadThreads({ selectFirst: true, collaborationId })
  }, [user?.id, loadThreads, collaborationId])

  useEffect(() => {
    if (!selectedThreadId) return
    let cancelled = false

    const run = async () => {
      if (cancelled) return
      await loadMessages(selectedThreadId)
    }

    run()
    const interval = setInterval(run, 5000)

    return () => {
      cancelled = true
      clearInterval(interval)
    }
  }, [selectedThreadId, loadMessages])

  const selectedThread = useMemo(
    () => threads.find((t) => String(t.id) === String(selectedThreadId)) || null,
    [threads, selectedThreadId],
  )

  const otherParticipantsLabel = useMemo(() => {
    if (!selectedThread || !user?.id) return ''
    const participants = (selectedThread.participants || []) as Array<{ id?: number | string; name?: string; email?: string }>
    const others = participants.filter((p) => String(p.id) !== String(user.id))
    const labels = others.map((p) => p.name || p.email).filter(Boolean)
    return labels.join(', ')
  }, [selectedThread, user?.id])

  const handleSelectThread = (threadId: string | number) => {
    setSelectedThreadId(String(threadId))
  }

  const handleSend = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (!selectedThreadId || !user?.id) return
    const form = e.currentTarget
    const bodyInput = form.elements.namedItem('body') as HTMLInputElement | null
    const value = bodyInput?.value?.trim() || ''
    if (!value) return
    setSending(true)
    setError(null)
    const { ok } = await createMessage({
      thread: Number(selectedThreadId),
      author: user.id,
      body: value,
    })
    setSending(false)
    if (!ok) {
      setError('Failed to send message.')
      return
    }
    if (bodyInput) bodyInput.value = ''
    await loadMessages(selectedThreadId)
  }

  return (
    <DashboardShell title="Messages">
      <div className="flex h-[calc(100vh-5rem)] min-h-[420px] -m-6">
        {/* Left: Chats list (WhatsApp-style sidebar) */}
        <aside className="w-[320px] shrink-0 flex flex-col border-r border-white/10 bg-black/20">
          <div className="shrink-0 px-4 py-3 border-b border-white/10">
            <h2 className="text-sm font-semibold uppercase tracking-wider opacity-90">Chats</h2>
          </div>
          <div className="flex-1 overflow-y-auto min-h-0">
            {loadingThreads && threads.length === 0 ? (
              <p className="px-4 py-4 text-sm opacity-60">Loading…</p>
            ) : threads.length === 0 ? (
              <p className="px-4 py-4 text-sm opacity-60">No conversations yet.</p>
            ) : (
              <ul>
                {threads.map((t) => {
                  const isActive = String(t.id) === String(selectedThreadId)
                  const participants = (t.participants || []) as Array<{ id?: number | string; name?: string; email?: string }>
                  const others = participants.filter((p) => !user?.id || String(p.id) !== String(user.id))
                  const label =
                    others.map((p) => p.name || p.email).filter(Boolean).join(', ') || t.title || 'Conversation'
                  const subtitle = t.title && String(t.title) !== label ? String(t.title) : 'No messages yet'

                  return (
                    <li key={String(t.id)}>
                      <button
                        type="button"
                        onClick={() => handleSelectThread(t.id)}
                        className={`w-full text-left flex items-center gap-3 px-4 py-3 hover:bg-white/10 transition-colors border-l-2 border-transparent ${
                          isActive ? 'bg-white/10 border-white/40' : ''
                        }`}
                      >
                        <div className="w-12 h-12 shrink-0 rounded-full bg-white/15 flex items-center justify-center text-lg font-medium uppercase">
                          {label.charAt(0) || '?'}
                        </div>
                        <div className="min-w-0 flex-1 py-0.5">
                          <div className="font-medium text-sm truncate">{label}</div>
                          <div className="text-xs opacity-60 truncate mt-0.5">{subtitle}</div>
                        </div>
                      </button>
                    </li>
                  )
                })}
              </ul>
            )}
          </div>
        </aside>

        {/* Right: Conversation (WhatsApp-style chat panel) */}
        <section className="flex-1 flex flex-col min-w-0 bg-[#0a0a0a]">
          {/* Chat header */}
          <div className="shrink-0 px-4 py-3 border-b border-white/10 flex items-center gap-3">
            {selectedThread ? (
              <>
                <div className="w-10 h-10 shrink-0 rounded-full bg-white/15 flex items-center justify-center text-sm font-medium uppercase">
                  {(otherParticipantsLabel || selectedThread.title || '?').charAt(0)}
                </div>
                <div className="min-w-0">
                  <p className="font-medium text-sm truncate">
                    {otherParticipantsLabel || selectedThread.title || 'Conversation'}
                  </p>
                  <p className="text-xs opacity-60 truncate">{selectedThread.title}</p>
                </div>
              </>
            ) : (
              <p className="text-sm opacity-60">Select a chat to start messaging</p>
            )}
          </div>

          {/* Messages area */}
          <div className="flex-1 overflow-y-auto min-h-0 px-4 py-4 space-y-3 bg-[#0a0a0a]">
            {loadingMessages && messages.length === 0 && selectedThread && (
              <p className="text-sm opacity-60">Loading messages…</p>
            )}
            {!selectedThread && (
              <div className="flex items-center justify-center h-full text-sm opacity-50">
                Select a chat from the left to view messages.
              </div>
            )}
            {selectedThread && messages.length === 0 && !loadingMessages && (
              <p className="text-sm opacity-60">No messages yet. Say hello.</p>
            )}
            {selectedThread &&
              messages.map((m) => {
                const isMine = user && String((m.author as any)?.id ?? m.author) === String(user.id)
                return (
                  <div
                    key={String(m.id)}
                    className={`flex ${isMine ? 'justify-end' : 'justify-start'}`}
                  >
                    <div
                      className={`max-w-[75%] rounded-2xl px-4 py-2.5 text-sm ${
                        isMine ? 'bg-white text-black rounded-br-md' : 'bg-white/10 text-white rounded-bl-md'
                      }`}
                    >
                      <p className="break-words">{String(m.body ?? '')}</p>
                    </div>
                  </div>
                )
              })}
          </div>

          {/* Input fixed at bottom */}
          <div className="shrink-0 border-t border-white/10 p-3 bg-[#0a0a0a]">
            <form onSubmit={handleSend} className="flex items-center gap-2">
              <input
                name="body"
                type="text"
                autoComplete="off"
                disabled={!selectedThread || sending}
                placeholder={selectedThread ? 'Type a message…' : 'Select a chat to start'}
                className="flex-1 bg-white/5 border border-white/15 rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:border-white/40 disabled:opacity-50"
              />
              <button
                type="submit"
                disabled={!selectedThread || sending}
                className="shrink-0 px-5 py-2.5 rounded-lg bg-white text-black text-sm font-medium disabled:opacity-50 hover:bg-white/90 transition-colors"
              >
                {sending ? '…' : 'Send'}
              </button>
            </form>
            {error && <p className="mt-2 text-xs text-red-400">{error}</p>}
          </div>
        </section>
      </div>
    </DashboardShell>
  )
}

