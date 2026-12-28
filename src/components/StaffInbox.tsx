import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { notify } from '../design-system/components/Feedback'
import { getTenantProfile } from '../tenant/tenantProfile'
import { usePlatformNotifications } from '../hooks/usePlatformNotifications'
import { NotificationCenter, NotificationHistoryList, platformToCenterItem, type CenterItem } from './NotificationCenter'
import { NotificationPreferencesPanel } from './NotificationPreferencesPanel'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from './ui/dialog'
import { salesPath } from './salesNav'
import { careLink } from './careNavigation'

export type StaffRole = 'sales' | 'care'
export type CareAlert = { ticket: string; label: string; at: number; notificationId?: string }
export type InboxOptions = {
  detail?: boolean
  eventId?: string
  alerts?: CareAlert[]
  historyHost?: HTMLElement | null
  openRecord?: (id: string, page: string) => boolean
}

// Only resolve destinations that the authenticated staff board actually exposes.
export function staffPage(role: StaffRole, pages: string[], item: CenterItem) {
  const dest = item.destination
  if (dest?.explanation || dest?.role && dest.role !== role) return
  const [area, path] = dest?.route?.split('/') ?? []
  if (area && area !== role) return
  const tab = dest?.tab || path
  const link = role === 'care' ? careLink : salesPath
  const exact = pages.find(page => link(page) === '#' + role + '/' + tab)
  if (exact) return exact
  if (role === 'care' && ['tickets', 'support'].includes(tab)) {
    return pages.find(page => page === 'All tickets') ?? pages.find(page => page === 'My tickets')
  }
  if (role === 'sales' && tab === 'team') return pages.find(page => page === 'Team performance' || page === 'Sales teams')
  if (role === 'sales' && tab === 'clients') return pages.find(page => page === 'Direct exhibitors')
}

type Props = InboxOptions & {
  role: StaffRole
  uid: string
  current: string
  pages: string[]
  go: (page: string) => void
}

export function useStaffInbox({role, uid, current, pages, go, detail, eventId, alerts, historyHost, openRecord}: Props) {
  const inbox = usePlatformNotifications({uid, role})
  const [dialog, setDialog] = useState<'history' | 'preferences' | null>(null)
  const trigger = useRef<HTMLDivElement>(null)
  const storage = 'kapt.staffReceipts.' + role + '.' + uid
  type Receipts = Record<string, {read?: boolean; archived?: boolean}>
  const [receipts, setReceipts] = useState<Receipts>(() => {
    try { return JSON.parse(localStorage.getItem(storage) || '{}') ?? {} } catch { return {} }
  })
  // Signals created before the shared inbox have no Firestore personal row.
  // Retain the existing feed and store only flags, never ticket text.
  const legacy: CenterItem[] = (alerts || []).filter(a => !a.notificationId).map(a => {
    const id = 'care:' + a.ticket + ':' + a.at
    return {
      id, title: a.label, description: 'Ticket ' + a.ticket, category: 'support',
      priority: a.label === 'Overdue' ? 'urgent' : 'informational', actionStatus: 'none',
      createdAtMs: a.at, read: !!receipts[id]?.read, archived: !!receipts[id]?.archived,
      muted: false, destination: {role, route: 'care/notifications', entityId: a.ticket},
    }
  })
  const items = [...inbox.items, ...inbox.archivedItems].map(platformToCenterItem)
    .concat(legacy).sort((a,b) => (b.createdAtMs ?? 0) - (a.createdAtMs ?? 0))
  const active = items.filter(item => !item.archived)
  const unread = active.filter(item => !item.muted && !item.read)
  const counts: Record<string, number> = {}
  const urgent = new Set<string>()
  const matches = (item: CenterItem) => {
    const event = item.destination?.exhibitionId || item.platform?.exhibitionId
    return !event || !eventId || event === eventId
  }
  for (const item of unread) {
    const page = staffPage(role, pages, item)
    if (!page || !matches(item)) continue
    counts[page] = (counts[page] || 0) + 1
    if (item.priority === 'urgent') urgent.add(page)
  }
  const patch = (ids: string[], field: 'read' | 'archived', value: boolean) => {
    const selected = new Set(ids)
    const remote = items.filter(i => i.platform && selected.has(i.id)).map(i => i.id)
    if (field === 'read' && remote.length) inbox.markRead(remote, value)
    if (field === 'archived') remote.forEach(id => inbox.archive(id, value))
    const local = legacy.filter(i => selected.has(i.id))
    if (!local.length) return
    const next = {...receipts}
    for (const {id} of local) next[id] = {...next[id], [field]: value}
    setReceipts(next)
    try { localStorage.setItem(storage, JSON.stringify(next)) }
    catch { notify.error('Older alert changes could not be saved on this device.') }
  }
  const visit = useRef<{page: string; event?: string; cutoff: number; seen: Set<string>} | null>(null)
  useLayoutEffect(() => {
    if (detail) { visit.current = null; return }
    if (!visit.current || visit.current.page !== current || visit.current.event !== eventId) {
      visit.current = {page: current, event: eventId, cutoff: Date.now(), seen: new Set()}
    }
    const {cutoff, seen} = visit.current
    const ids: string[] = []
    for (const item of items) {
      if (seen.has(item.id) || !matches(item) || staffPage(role, pages, item) !== current) continue
      seen.add(item.id)
      if (!item.read && !item.archived && !item.muted && item.createdAtMs && item.createdAtMs < cutoff) ids.push(item.id)
    }
    if (ids.length) patch(ids, 'read', true)
  })
  useEffect(() => {
    if (inbox.loadError) notify.error('Could not sync notifications. Reload to retry.')
  }, [inbox.loadError])
  const shared = {
    categories: inbox.categories,
    onMarkRead: (ids: string[]) => patch(ids, 'read', true),
    onArchive: (id: string, value: boolean) => patch([id], 'archived', value),
    onResolveAction: inbox.resolveAction,
    onOpenItem: (item: CenterItem) => {
      const page = staffPage(role, pages, item)
      const id = item.destination?.entityId || item.platform?.entityId
      setDialog(null)
      if (!page || !matches(item)) {
        notify.info(item.destination?.explanation || 'This destination is outside your current workspace.')
        return
      }
      if (id && openRecord?.(id, page)) {
        if (!item.read) patch([item.id], 'read', true)
        return
      }
      go(page)
      if (!item.read) patch([item.id], 'read', true)
    },
  }
  const history = <NotificationHistoryList items={items} {...shared} />
  const controls = <div ref={trigger} className="order-3 shrink-0">
    <NotificationCenter {...shared} items={active} unreadCount={unread.length}
      actionCount={active.filter(i => !i.muted && i.actionStatus === 'pending').length}
      onMarkUnread={id => patch([id], 'read', false)}
      onMarkAllRead={() => patch(active.filter(i => !i.read).map(i => i.id), 'read', true)}
      onOpenHistory={() => setDialog('history')} onOpenPreferences={() => setDialog('preferences')} />
    {historyHost && createPortal(history, historyHost)}
    <Dialog open={!!dialog} onOpenChange={open => { if (!open) setDialog(null) }}>
      <DialogContent className="max-h-[90dvh] w-[calc(100%-2rem)] sm:max-w-4xl overflow-y-auto [grid-template-columns:minmax(0,1fr)]"
        onCloseAutoFocus={e => { e.preventDefault(); trigger.current?.querySelector('button')?.focus() }}>
        <DialogTitle>{dialog === 'preferences' ? 'Notification preferences' : 'Notification history'}</DialogTitle>
        <DialogDescription>{dialog === 'preferences' ? `These settings apply across your ${getTenantProfile().name} dashboards. Essential notices remain enabled.` : 'Review activity, archived notices and outstanding actions.'}</DialogDescription>
        {dialog === 'preferences' ? <NotificationPreferencesPanel uid={uid} /> : history}
      </DialogContent>
    </Dialog>
  </div>
  return {counts, urgent, controls}
}
