import React, { useEffect, useState, useRef } from 'react'
import { getFunctions, httpsCallable } from 'firebase/functions'
import { doc, onSnapshot } from 'firebase/firestore'
import {
  ArrowLeft,
  ArrowRight,
  MapPin,
  Home,
  Users,
  Wallet,
  Plus,
  User,
  CheckCircle,
  CalendarDays,
  Download,
  Printer,
  Copy,
  ChevronRight,
  Store,
  Search,
  Phone,
  Send,
  LayoutDashboard,
  Map as MapIcon,
  UsersRound,
  Contact,
  CalendarCheck,
  Receipt,
  HandCoins,
  BadgeDollarSign,
  Target,
  Trophy,
  Percent,
  ChartColumn,
  Settings as SettingsIcon,
} from 'lucide-react'
import { auth, db } from '../firebase/config'
import { useAuth } from '../firebase/authContext'
import { salesRole, localCareEnabled } from '../localCare'
import { Button, SurfaceCard, CardHeader, EmptyState, Skeleton } from '../design-system/components/Primitives'
import { StaffShell, StaffNavigation } from './StaffShell'
import { Progress } from './ui/progress'
import { Input } from './ui/input'
import { Textarea } from './ui/textarea'
import { QrCodeSvg } from './QrCodeSvg'
import { buildPublicStandUrl } from '../firebase/phase4Service'
import { salesPages, salesPath } from './salesNav'

type Params = Record<string, unknown>
type Agent = {
  managerRole?: boolean
  name: string
  email: string
  eventId: string
  active: boolean
  team: string
  manager: string
  hall: string
  discount: number
  rate: number | null
  cashLimit: number
  target: number
}
type Client = {
  requiresCode?: boolean
  transferRequest?: string
  hasMedia?: boolean
  id: string
  agent: string
  seller: string
  eventId: string
  company: string
  event: string
  hall: string
  stand: string
  email: string
  contact: string
  phone: string
  country: string
  industry: string
  notes: string
  follow: string
  currency: string
  total: number
  received: number
  change: number
  fx: number
  discount: number
  usd: number
  commission: number
  commissionState: string
  status: string
  paid: boolean
  method: string
  receipt: string
  created: number
  paidAt: number
  expires: number
  activated: number
  validUntil: number
  token: string
  remitted: number
  remittance: string
  payout: string
  bankReference: string
  sandbox: boolean
}
type Policy = {
  price: number
  commission: number
  promo: number
  complimentary: boolean
  managed: boolean
  minPayout: number
  hours: number
  rates: Record<string, number>
  methods: string[]
}
type EventInfo = {
  id: string
  name: string
  venue: string
  startDate: string
  endDate: string
  partnershipVerified: boolean
}
type Stats = {
  email: string
  name: string
  active: boolean
  team: string
  target: number
  records: Pick<Client, 'created' | 'paid' | 'usd' | 'activated' | 'status' | 'event'>[]
}
type Feed = {
  manager?: boolean
  stats: Stats[]
  planVersion: string
  draft?: { values: Record<string, string>; updated: number }
  leaderboard: { name: string; count: number }[]
  admin: boolean
  sandbox: boolean
  me: Agent
  policy: Policy
  events: EventInfo[]
  methods: string[]
  team: Agent[]
  sales: Client[]
  coverage: { stand: string; status: string; agent: string; sale: string }[]
  audit: { op: string; target: string; email: string; at: number }[]
  settlements: {
    id: string
    agent: string
    status: string
    op: string
    method: string
    details: string
    amount: number
    currency: string
    created: number
  }[]
}
type Result = { passcode?: string; id?: string; quote?: { total: number; fx: number } }
type Run = (op: string, d?: Params) => Promise<Result>
const api = async <T,>(op: string, d: Params = {}) =>
  (await httpsCallable<Params, T>(getFunctions(auth.app), 'directSales')({ ...d, op })).data
const message = (e: unknown) => (e instanceof Error ? e.message : 'Unable to complete request')
const scale = (code: string) => (['UGX', 'RWF'].includes(code) ? 1 : 100)
const cash = (n: number, currency = 'USD') =>
  new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
    maximumFractionDigits: scale(currency) === 1 ? 0 : 2,
    minimumFractionDigits: 0,
  }).format(n / scale(currency))
const sum = (sales: Client[], key: 'usd' | 'commission' | 'total') => sales.reduce((n, t) => n + t[key], 0)
const date = (n: number) => new Date(n).toLocaleString()
const today = () => new Date().setHours(0, 0, 0, 0)
const options = 'w-full min-h-11 rounded-xl border border-border bg-card px-3 text-foreground'
const grid = 'grid gap-4 sm:grid-cols-2'
const label = 'grid min-w-0 content-start gap-2 text-sm font-medium'
const sellerPages = ['Home', 'Clients', 'Register', 'Earnings', 'Profile']
const icons = [Home, Users, Plus, Wallet, User]
const states = ['Not approached', 'Approached', 'Interested', 'Declined', 'Follow-up requested']
const colors: Record<string, string> = {
  'Not approached': 'bg-neutral-400',
  Approached: 'bg-blue-500',
  Interested: 'bg-yellow-400',
  Declined: 'bg-red-500',
  'Follow-up requested': 'bg-purple-500',
  Paid: 'bg-green-500',
  'Awaiting payment': 'bg-orange-500',
}
function Select({ values, ...rest }: { values: string[] } & React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select className={options} {...rest}>
      {values.map((v) => (
        <option key={v}>{v}</option>
      ))}
    </select>
  )
}
function Field({ title, ...props }: { title: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className={label}>
      {title}
      <Input {...props} />
    </label>
  )
}
function Metrics({ items }: { items: Record<string, string | number> }) {
  return (
    <div
      className={
        Object.keys(items).length === 4
          ? 'grid grid-cols-2 gap-3 md:grid-cols-4'
          : 'grid grid-cols-2 gap-3 md:grid-cols-3'
      }
    >
      {Object.entries(items).map(([name, value]) => (
        <SurfaceCard key={name} padding="p-4" className="min-w-0">
          <p className="text-sm text-muted-foreground">{name}</p>
          <strong className="mt-2 block break-words font-display text-2xl tabular-nums">{value}</strong>
        </SurfaceCard>
      ))}
    </div>
  )
}
function Action({
  run,
  op,
  data = {},
  children,
  title,
  done,
}: {
  run: Run
  op: string
  data?: Params
  children?: React.ReactNode
  title: string
  done?: (r: Result) => void
}) {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState('')
  const retry = useRef({ body: '', key: '' })
  return (
    <form
      className="space-y-3"
      onSubmit={async (e) => {
        e.preventDefault()
        const el = e.currentTarget
        const fields = new FormData(el)
        const params: Params = { ...Object.fromEntries(fields), ...data }
        el.querySelectorAll<HTMLInputElement>('input[type=number]').forEach(
          (i) => (params[i.name] = i.value === '' ? null : Number(i.value)),
        )
        el.querySelectorAll<HTMLInputElement>('input[type=checkbox]').forEach(
          (i) => (params[i.name] = i.checked),
        )
        if (op === 'settings') {
          params.methods = fields.getAll('method')
          const rates: Params = {}
          Object.keys(params)
            .filter((k) => k.startsWith('fx-'))
            .forEach((k) => (rates[k.slice(3)] = params[k]))
          params.rates = rates
        }
        const body = JSON.stringify(params)
        if (retry.current.body !== body) retry.current = { body, key: crypto.randomUUID() }
        setBusy(true)
        setError('')
        try {
          const result = await run(op, { ...params, key: retry.current.key })
          retry.current.body = ''
          done?.(result)
        } catch (e) {
          setError(message(e))
        } finally {
          setBusy(false)
        }
      }}
    >
      {children}
      {error && (
        <p className="text-danger" role="alert">
          {error}
        </p>
      )}
      <Button type="submit" loading={busy}>
        {title}
      </Button>
    </form>
  )
}
function Registration({
  feed,
  event,
  run,
  stand,
  existing,
  finish,
}: {
  feed: Feed
  event: EventInfo
  run: Run
  stand: string
  existing?: Client
  finish: (id: string) => void
}) {
  const { me, policy: p } = feed
  const key = 'sales.draft.' + auth.currentUser?.uid + '.' + me.eventId + '.' + (existing?.id || 'new')
  const [draft, setDraft] = useState<Record<string, string>>(() => {
    const local = JSON.parse(localStorage.getItem(key) || '{}')
    const saved =
      !existing && feed.draft && feed.draft.updated > Number(local.updated || 0)
        ? { ...feed.draft.values, updated: String(feed.draft.updated) }
        : local
    return {
      company: existing?.company || '',
      email: existing?.email || '',
      hall: me.hall,
      stand: existing?.stand || '',
      method: p.methods[0],
      currency: 'USD',
      discount: '0',
      ...saved,
      ...(stand ? { stand } : {}),
    }
  })
  const [step, setStep] = useState(existing ? 3 : 1),
    [busy, setBusy] = useState(false),
    [error, setError] = useState('')
  const [online, setOnline] = useState(navigator.onLine)
  useEffect(() => {
    const sync = () => setOnline(navigator.onLine)
    window.addEventListener('online', sync)
    window.addEventListener('offline', sync)
    return () => {
      window.removeEventListener('online', sync)
      window.removeEventListener('offline', sync)
    }
  }, [])
  function change(k: string, value: string) {
    const next = { ...draft, [k]: value, updated: String(Date.now()) }
    setDraft(next)
    localStorage.setItem(key, JSON.stringify(next))
    setError('')
  }
  const [syncNote, setSyncNote] = useState('')
  useEffect(() => {
    if (existing || !online || !draft.updated || busy) return
    let cancelled = false
    setSyncNote('Draft pending sync')
    const timer = setTimeout(() => {
      api('draft', {
        key: crypto.randomUUID(),
        eventId: event.id,
        updated: Number(draft.updated),
        fields: Object.fromEntries(
          ['company', 'contact', 'phone', 'email', 'stand', 'hall', 'notes', 'country', 'industry'].map(
            (k) => [k, draft[k] || ''],
          ),
        ),
        submission: request.current,
      }).then(
        () => {
          if (!cancelled) setSyncNote('Contact and stand details synced')
        },
        (err) => {
          if (!cancelled) setSyncNote('Saved locally · ' + message(err))
        },
      )
    }, 850)
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [draft, online, busy, existing?.id, event.id])
  const [scan, setScan] = useState('')
  function imageInput(k: string, title: string) {
    return (
      <label className={label}>
        {title}
        <input
          className="w-full min-w-0 text-sm"
          type="file"
          accept="image/jpeg,image/png,image/webp"
          disabled={busy}
          onChange={async (e) => {
            const file = e.target.files?.[0]
            if (!file) return
            e.target.value = ''
            setError('')
            setBusy(true)
            try {
              if (file.size > 12000000) throw Error('Choose a photo smaller than 12 MB')
              if (k === 'card') {
                setScan('Reading card on this device…')
                const result = await (await import('./salesScan')).scanCard(file)
                const next = {
                  ...draft,
                  updated: String(Date.now()),
                  email: draft.email || result.email || '',
                  phone: draft.phone || result.phone || '',
                }
                localStorage.setItem(key, JSON.stringify(next))
                setDraft(next)
                setScan('Check the email and phone before continuing. Existing entries were preserved.')
                return
              }
              const bitmap = await createImageBitmap(file)
              const canvas = document.createElement('canvas')
              const ratio = Math.min(1, 420 / Math.max(bitmap.width, bitmap.height))
              canvas.width = bitmap.width * ratio
              canvas.height = bitmap.height * ratio
              canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
              bitmap.close()
              const src = canvas.toDataURL('image/jpeg', 0.68)
              if (src.length > 125000) throw Error('Choose a smaller image')
              change(k, src)
            } catch (err) {
              setScan('')
              setError(message(err))
            } finally {
              setBusy(false)
            }
          }}
        />
        {draft[k] && <img className="size-20 rounded-lg object-contain" src={draft[k]} alt={title} />}
      </label>
    )
  }
  const field = (k: string, title: string, required = false, type = 'text') => (
    <Field
      key={k}
      name={k}
      title={title}
      type={type}
      maxLength={k === 'stand' ? 32 : 100}
      required={required}
      value={draft[k] || ''}
      onChange={(e) => change(k, e.target.value)}
    />
  )
  const code = draft.currency,
    fx = p.rates[code],
    discount = p.complimentary && draft.comp === 'yes' ? 100 : Math.max(p.promo, Number(draft.discount))
  const usd = Math.round(p.price * (100 - discount)),
    total = Math.round((usd * fx * scale(code)) / 100)
  const received = Number(draft.received || 0)
  const method = total === 0 ? 'Complimentary' : draft.method
  const request = useRef(crypto.randomUUID())
  if (event.partnershipVerified || p.managed)
    return (
      <EmptyState
        title="Organiser-managed exhibition"
        description="Use the organiser’s invitation to avoid charging twice."
      />
    )
  return (
    <SurfaceCard className="space-y-4">
      <CardHeader
        title={['', 'Company details', 'Exhibition details', 'Confirm and activate'][step]}
        subtitle={
          'Step ' +
          step +
          ' of 3 · ' +
          (online ? syncNote || 'Draft saved on this device' : 'Offline · Draft saved locally')
        }
      />
      <Progress aria-label="Registration progress" className="h-2 [&>div]:bg-[var(--ds-accent)]" value={100*step/3} />
      <form
        className="space-y-4"
        onSubmit={async (e) => {
          e.preventDefault()
          setError('')
          if (step === 1) {
            window.scrollTo(0, 0)
            setStep(2)
            return
          }
          if (busy) return
          if (!online) {
            setError('Reconnect to verify the stand and payment.')
            return
          }
          const data = {
            ...draft,
            discount: Number(draft.discount),
            received,
            total,
            fx,
            comp: draft.comp === 'yes',
            id: existing?.id || '',
            key: request.current,
          }
          setBusy(true)
          try {
            if (step === 2) {
              await run('check', data)
              window.scrollTo(0, 0)
              setStep(3)
            } else {
              const result = await run(existing ? 'collect' : 'register', data)
              localStorage.removeItem(key)
              finish(result.id!)
            }
          } catch (e) {
            setError(message(e))
          } finally {
            setBusy(false)
          }
        }}
      >
        {step === 1 ? (
          <div className={grid}>
            {field('company', 'Company name', true)}
            {field('contact', 'Contact name', true)}
            {field('phone', 'Phone', true, 'tel')}
            {field('email', 'Email (optional)', false, 'email')}
            {imageInput('card', 'Scan business card')}
            {imageInput('logo', 'Company logo')}
            <Field
              title="Public brochure URL (optional)"
              type="url"
              maxLength={500}
              value={draft.brochure || ''}
              placeholder="https://"
              onChange={(e) => change('brochure', e.target.value)}
            />
            {scan && <p role="status">{scan}</p>}
            {field('country', 'Country')}
            {field('industry', 'Industry')}
            <label className={label + ' sm:col-span-2'}>
              Internal notes
              <Textarea
                maxLength={1000}
                value={draft.notes || ''}
                onChange={(e) => change('notes', e.target.value)}
              />
            </label>
          </div>
        ) : step === 2 ? (
          <>
            <h3 className="font-semibold">{event.name}</h3>
            <p>
              {event.venue} · {event.startDate} – {event.endDate}
            </p>
            <div className={grid}>
              {me.hall ? <Field title="Hall" value={me.hall} readOnly /> : field('hall', 'Hall')}
              {field('stand', 'Stand number', true)}
            </div>
            {imageInput('photo', 'Stand photo')}
            {p.methods.includes('Pay later') && (
              <label className={label}>
                Payment status
                <Select
                  values={['Collect now', 'Pending']}
                  value={draft.method === 'Pay later' ? 'Pending' : 'Collect now'}
                  onChange={(e) =>
                    change(
                      'method',
                      e.target.value === 'Pending'
                        ? 'Pay later'
                        : p.methods.find((m) => m !== 'Pay later') || 'Pay later',
                    )
                  }
                />
              </label>
            )}
            <p>
              Standard participation · One event and five days of reporting. Rentals and services cost extra.
            </p>
          </>
        ) : (
          <>
            <CardHeader title={draft.company} subtitle={event.name + ' · Stand ' + draft.stand} />
            <p className="break-words">
              {draft.contact || existing?.contact} · {draft.phone || existing?.phone} ·{' '}
              {draft.email || 'No email supplied'}
            </p>
            <div className={grid}>
              <label className={label}>
                Currency
                <Select
                  values={Object.keys(p.rates).filter((k) => p.rates[k] > 0)}
                  value={code}
                  onChange={(e) => change('currency', e.target.value)}
                />
              </label>
              <Field
                title={'Discount % · max ' + me.discount}
                type="number"
                max={me.discount}
                min={0}
                value={draft.discount}
                onChange={(e) => change('discount', e.target.value)}
              />
            </div>
            {p.complimentary && (
              <label className="flex gap-2">
                <input
                  type="checkbox"
                  checked={draft.comp === 'yes'}
                  onChange={(e) => change('comp', e.target.checked ? 'yes' : 'no')}
                />{' '}
                Complimentary access
              </label>
            )}
            <p>
              Participation {cash(p.price * 100)} · {discount}% off · 1 USD = {fx} {code}
            </p>
            <div className="flex justify-between border-t border-border pt-4">
              <span>Amount due</span>
              <strong className="text-2xl">{cash(total, code)}</strong>
            </div>
            {total > 0 && (
              <label className={label}>
                Payment method
                <Select
                  values={p.methods}
                  value={method}
                  onChange={(e) => change('method', e.target.value)}
                />
              </label>
            )}
            {method === 'Cash' ? (
              <>
                <Field
                  title={'Cash received (' + code + ')'}
                  type="number"
                  step={1 / scale(code)}
                  required
                  min={total / scale(code)}
                  value={draft.received || ''}
                  onChange={(e) => change('received', e.target.value)}
                />
                <p>Change due · {cash(Math.max(0, Math.round(received * scale(code)) - total), code)}</p>
              </>
            ) : method === 'Bank transfer' ? (
              field('reference', 'Bank reference', true)
            ) : method === 'Pay later' ? (
              <p>Activation stays locked until payment.</p>
            ) : method !== 'Complimentary' ? (
              <p>Local payment simulation only. No funds will move.</p>
            ) : null}
          </>
        )}
        {error && (
          <p role="alert" className="text-danger">
            {error}
          </p>
        )}
        <div className="flex flex-wrap justify-between gap-3">
          {step > 1 && !existing && (
            <Button
              type="button"
              variant="secondary"
              disabled={busy}
              onClick={() => {
                setStep(step - 1)
                setError('')
              }}
            >
              Back
            </Button>
          )}
          <Button type="submit" loading={busy}>
            {step < 3
              ? 'Continue'
              : method === 'Cash'
                ? 'Confirm cash received'
                : method === 'Pay later'
                  ? 'Save unpaid'
                  : method === 'Bank transfer'
                    ? 'Submit for verification'
                    : method === 'Complimentary'
                      ? 'Issue access'
                      : 'Simulate successful payment'}{' '}
            <ArrowRight size={16} />
          </Button>
        </div>
      </form>
    </SurfaceCard>
  )
}

function download(blob: Blob, name: string) {
  const a = document.createElement('a'),
    url = URL.createObjectURL(blob)
  a.href = url
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
function Detail({
  t,
  feed,
  run,
  collect,
  again,
}: {
  t: Client
  feed: Feed
  run: Run
  collect: () => void
  again: () => void
}) {
  const [temp, showTemp] = useState('')
  const [notice, setNotice] = useState('')
  const [images, setImages] = useState<{ logo?: string; photo?: string }>({})
  useEffect(() => {
    if (t.hasMedia)
      void api<typeof images>('media', { id: t.id }).then(setImages, () => setNotice('Could not load images'))
  }, [t.id, t.hasMedia])
  const ref = useRef<HTMLDivElement>(null)
  const pub = buildPublicStandUrl(t.eventId, t.stand, t.id) + (salesRole ? '&salesLocal=visitor' : '')
  const link =
    location.origin + '/' + (salesRole ? '?salesLocal=buyer' : '') + '#sales/activate/' + t.id + '/' + t.token
  const amount = cash(t.total, t.currency)
  const receipt = [
    t.sandbox ? 'KAPT TEST RECEIPT' : 'KAPT receipt',
    t.company,
    t.event + ' · Stand ' + t.stand,
    t.receipt,
    t.method + ' · ' + amount + ' · ' + t.status,
    date(t.paidAt),
    'Collected by ' + t.seller,
    'Discount ' + t.discount + '% / 1 USD = ' + t.fx + ' ' + t.currency,
    ...(t.method === 'Cash'
      ? ['Received ' + cash(t.received, t.currency), 'Change ' + cash(t.change, t.currency)]
      : []),
  ]
  const userID = 'KAPT-' + t.id.slice(5, 17).toUpperCase()
  const text = [
    '*Welcome to KAPT!* 👋',
    t.event + ' · ' + t.company + ' · Stand ' + t.stand,
    'Exhibitor ID · ' + userID,
    'Collect leads, schedule meetings, hire services, rent equipment and download your exhibition reports.',
    'Your receipt · ' + t.receipt + ' · ' + amount,
    t.token && t.validUntil > Date.now()
      ? 'Activate your account privately · ' + link
      : t.activated
        ? 'Sign in at ' + location.origin
        : 'Please request a fresh activation link.',
    'Welcome aboard! — The KAPT Team',
  ].join('\n')
  const encoded = encodeURIComponent(text)
  async function save(format: string) {
    const svg = new XMLSerializer().serializeToString(ref.current!.querySelector('svg')!)
    const blob = new Blob([svg], { type: 'image/svg+xml' })
    if (format === 'SVG') {
      download(blob, t.id + '.svg')
      return
    }
    const img = new Image(),
      url = URL.createObjectURL(blob)
    img.src = url
    await img.decode()
    URL.revokeObjectURL(url)
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 1024
    canvas.getContext('2d')!.drawImage(img, 0, 0, 1024, 1024)
    if (format === 'PNG') {
      canvas.toBlob((b) => b && download(b, t.id + '.png'))
      return
    }
    const { jsPDF } = await import('jspdf')
    const pdf = new jsPDF()
    if (format === 'Receipt') {
      pdf.setFontSize(13)
      pdf.text(receipt.join('\n\n'), 18, 28, { maxWidth: 172 })
      pdf.save(t.receipt + '.pdf')
      return
    }
    pdf.setFontSize(24)
    pdf.text('KAPT', 105, 30, { align: 'center' })
    pdf.setFontSize(16)
    pdf.text(t.company, 105, 52, { align: 'center', maxWidth: 180 })
    pdf.addImage(canvas, 'PNG', 35, 70, 140, 140)
    pdf.text('Stand ' + t.stand + ' / ' + t.event, 105, 230, { align: 'center', maxWidth: 180 })
    pdf.text('Scan to connect', 105, 260, { align: 'center' })
    if (format === 'Print') {
      pdf.autoPrint()
      window.open(pdf.output('bloburl'), '_blank', 'noopener')
    } else pdf.save(t.id + '.pdf')
  }
  return (
    <div className="space-y-4">
      <SurfaceCard className="space-y-4">
        <p
          role="status"
          className="flex items-center gap-2 font-semibold motion-safe:animate-in motion-safe:fade-in"
        >
          {t.paid && <CheckCircle className="text-blue-600" />}
          {t.paid
            ? t.activated
              ? 'Account active'
              : 'Registration successful · Awaiting activation'
            : t.status}
        </p>
        <p className="text-sm">{userID}</p>
        <CardHeader title={t.company} subtitle={t.event + ' · ' + t.hall + ' · Stand ' + t.stand} />
        <div className="flex flex-wrap items-center gap-3">
          <strong>
            {amount} · {t.status}
          </strong>
          <span>
            {!t.paid || t.expires < Date.now()
              ? 'Access locked'
              : t.activated
                ? 'Activated'
                : 'Ready for activation'}
          </span>
        </div>
        {t.hasMedia && (
          <div className="flex gap-2">
            {Object.entries(images).map(
              ([name, src]) =>
                src && (
                  <a key={name} download={name + '.jpg'} href={src}>
                    <img
                      className="size-28 rounded-lg object-contain"
                      src={src}
                      alt={name === 'logo' ? 'Company logo' : 'Stand photo'}
                    />
                  </a>
                ),
            )}
          </div>
        )}
        <p className="break-words">
          {t.contact} · {t.email} ·{' '}
          <a className="underline" href={'tel:' + t.phone}>
            {t.phone}
          </a>
        </p>
        {t.paid && (
          <>
            <p className="break-all text-sm">
              {t.receipt} · {t.method} · {date(t.paidAt)}
            </p>
            <div className={grid}>
              <div className="space-y-3">
                <h3 className="font-semibold">Public stand QR</h3>
                <div ref={ref}>
                  <QrCodeSvg value={pub} size={170} />
                </div>
                <div className="flex flex-wrap gap-2">
                  {['PNG', 'SVG', 'PDF', 'Print'].map((x) => (
                    <Button size="sm" variant="secondary" key={x} onClick={() => void save(x)}>
                      {x === 'Print' ? <Printer size={16} /> : null}
                      {x}
                    </Button>
                  ))}
                </div>
                <a className="block underline" target="_blank" rel="noreferrer" href={pub}>
                  Preview stand
                </a>
              </div>
              {!t.activated && t.expires > Date.now() && (
                <div className="space-y-3">
                  <h3 className="font-semibold">Private activation QR</h3>
                  {t.validUntil > Date.now() ? (
                    <>
                      <QrCodeSvg value={link} size={170} label="Private activation code" />
                      <p className="text-sm">Single use · expires {date(t.validUntil)}</p>
                      <a className="block underline" href={link} target="_blank" rel="noreferrer">
                        Open activation link
                      </a>
                    </>
                  ) : (
                    <p>Link expired</p>
                  )}
                  {t.validUntil > Date.now() && (
                    <>
                      <Action
                        run={run}
                        op="passcode"
                        title={
                          t.requiresCode ? 'Regenerate temporary password' : 'Generate temporary password'
                        }
                        data={{ id: t.id }}
                        done={(r) => showTemp(r.passcode || '')}
                      />
                      <p className="text-sm">
                        Optional extra protection. Generating a password replaces the link. Give the new
                        password separately.
                      </p>
                      {temp && t.requiresCode && (
                        <output className="block break-all font-mono">{temp}</output>
                      )}
                    </>
                  )}
                  <Action
                    op="rotate"
                    data={{ id: t.id }}
                    run={run}
                    title="Replace activation link"
                    done={() => {
                      showTemp('')
                      setNotice('Previous link and temporary password disabled')
                    }}
                  />
                </div>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-3 border-t border-border pt-4">
              <Button onClick={() => void save('Receipt')}>
                <Download size={16} />
                Receipt
              </Button>
              <Button
                variant="secondary"
                onClick={() =>
                  navigator.clipboard.writeText(text).then(
                    () => setNotice('Details copied'),
                    () => setNotice('Clipboard unavailable'),
                  )
                }
              >
                <Copy size={16} />
                Copy details
              </Button>
              <a
                className="order-first inline-flex min-h-12 items-center rounded-full bg-[var(--ds-accent)] px-4 font-semibold text-white"
                target="_blank"
                rel="noreferrer"
                href={'https://wa.me/' + t.phone.replace(/\D/g, '') + '?text=' + encoded}
              >
                Share via WhatsApp
              </a>
              {t.email && (
                <a
                  className="underline"
                  href={'mailto:' + encodeURIComponent(t.email) + '?subject=KAPT&body=' + encoded}
                >
                  Email
                </a>
              )}
              <a className="underline" href={'sms:' + t.phone.replace(/[^\d+]/g, '') + '?body=' + encoded}>
                SMS
              </a>
            </div>
          </>
        )}
        {!feed.admin && t.status === 'Unpaid' && t.seller === feed.me.email && (
          <Button onClick={collect}>Collect payment</Button>
        )}
        {notice && <p role="status">{notice}</p>}
        {!feed.admin && (
          <Button variant="outline" onClick={again}>
            Register another client
          </Button>
        )}
      </SurfaceCard>
      <SurfaceCard className="space-y-4">
        <Action
          run={run}
          op="edit"
          data={{ id: t.id }}
          title="Save client"
          done={() => setNotice('Client updated')}
        >
          <div className={grid}>
            <Field required name="contact" title="Contact name" defaultValue={t.contact} />
            <Field required name="phone" title="Phone" defaultValue={t.phone} />
          </div>
          {!t.activated && (
            <Field required title="Stand number" name="stand" defaultValue={t.stand} maxLength={32} />
          )}
          <Field title="Follow-up date" name="follow" type="date" defaultValue={t.follow} />
          <label className={label}>
            Internal notes
            <Textarea name="notes" defaultValue={t.notes} />
          </label>
        </Action>
        {t.transferRequest ? (
          <p>Transfer requested · {t.transferRequest}</p>
        ) : (
          !feed.admin && (
            <Action run={run} op="requestTransfer" data={{ id: t.id }} title="Request transfer">
              <Field title="Reason or preferred agent" required name="reason" />
            </Action>
          )
        )}
        {feed.admin && (
          <>
            <Action run={run} op="transfer" data={{ id: t.id }} title="Transfer client">
              <Select
                required
                aria-label="New agent"
                name="agent"
                values={feed.team
                  .filter((a) => a.active && !a.managerRole && a.eventId === t.eventId && a.email !== t.agent)
                  .map((a) => a.email)}
              />
            </Action>
            {t.status === 'Awaiting verification' && (
              <Action
                run={run}
                op="verify"
                data={{ id: t.id, eventId: t.eventId }}
                title="Confirm funds received"
              >
                <p>{t.bankReference}</p>
                <Field title="Verified bank reference" required name="reference" />
              </Action>
            )}
            {t.paid && (
              <details>
                <summary className="cursor-pointer">Refund or dispute</summary>
                {['refund', 'dispute'].map((op) => (
                  <Action key={op} op={op} data={{ id: t.id }} run={run} title={'Record ' + op}>
                    <Field required name="reason" title="Reason and external reference" />
                  </Action>
                ))}
              </details>
            )}
          </>
        )}
      </SurfaceCard>
    </div>
  )
}
function Directory({
  rows,
  open,
  initial = 'All clients',
}: {
  initial?: string
  rows: Client[]
  open: (id: string) => void
}) {
  const [search, setSearch] = useState(''),
    [state, setState] = useState(initial)
  const filters: Record<string, (t: Client) => boolean> = {
    'All clients': () => true,
    Registered: (t) => !!t.created,
    'My QR codes': (t) => t.paid && t.expires > Date.now(),
    'Transfer requests': (t) => !!t.transferRequest,
    Trial: (t) => t.method === 'Complimentary' && t.paid && t.expires > Date.now(),
    'Payment pending': (t) => ['Unpaid', 'Awaiting verification'].includes(t.status),
    Active: (t) => !!t.activated && t.expires > Date.now() && t.paid,
    'Awaiting activation': (t) => !t.activated && t.paid && t.expires > Date.now(),
    Paid: (t) => t.paid,
    Unpaid: (t) => t.status === 'Unpaid',
    Cash: (t) => t.method === 'Cash',
    'Pending verification': (t) => t.status === 'Awaiting verification',
    'Follow-up required': (t) => !!t.follow,
    'Expired accounts': (t) => t.expires < Date.now(),
  }
  const visible = rows
    .filter(
      (t) =>
        filters[state](t) &&
        [t.company, t.contact, t.stand, t.email, t.receipt]
          .join(' ')
          .toLowerCase()
          .includes(search.toLowerCase()),
    )
    .sort((a, b) => b.created - a.created)
  return (
    <SurfaceCard className="space-y-4">
      <div className={grid}>
        <Input
          type="search"
          aria-label="Search clients"
          placeholder="Search company, stand or receipt"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <Select
          aria-label="Client status"
          values={Object.keys(filters)}
          value={state}
          onChange={(e) => setState(e.target.value)}
        />
      </div>
      {!visible.length && <EmptyState title="No matching clients" />}
      {visible.map((t) => (
        <button
          key={t.id}
          onClick={() => open(t.id)}
          className="flex w-full items-center justify-between gap-2 border-t border-border py-3 text-left"
        >
          <span className="min-w-0 break-words">
            <strong>{t.company}</strong>
            <span className="block text-sm text-muted-foreground">
              {t.event} · {t.hall} · {t.stand} · {t.status}{' '}
              {t.expires <= Date.now()
                ? '· Expired'
                : t.paid
                  ? t.activated
                    ? '· Active'
                    : '· Awaiting activation'
                  : ''}
              {t.transferRequest ? ' · Transfer requested' : ''}
            </span>
          </span>
          <span className="flex items-center gap-2">
            {cash(t.total, t.currency)}
            <ChevronRight size={16} />
          </span>
        </button>
      ))}
    </SurfaceCard>
  )
}

type Props = { feed: Feed; run: Run }
function Settings({ feed, run }: { feed: Feed; run: Run }) {
  const p = feed.policy
  return (
    <SurfaceCard>
      <Action op="settings" run={run} title="Save sales settings">
        <CardHeader
          title="Participation pricing"
          subtitle="Amounts in USD. Exchange rates are manual estimates until configured."
        />
        <div className={grid}>
          {(['price', 'commission', 'promo', 'minPayout', 'hours'] as const).map((k, i) => (
            <Field
              key={k}
              title={
                [
                  'Participation fee',
                  'Default commission %',
                  'Promotion %',
                  'Minimum withdrawal',
                  'Activation validity (hours)',
                ][i]
              }
              type="number"
              required
              min={0}
              step="any"
              name={k}
              defaultValue={p[k]}
            />
          ))}
        </div>
        <label className="block">
          <input name="managed" type="checkbox" defaultChecked={p.managed} /> Organiser managed · block direct
          sales
        </label>
        <label className="block">
          <input name="complimentary" type="checkbox" defaultChecked={p.complimentary} /> Permit complimentary
          accounts
        </label>
        <h3 className="font-semibold">Payment methods</h3>
        <div className="grid grid-cols-2 gap-2">
          {feed.methods
            .filter((m) => feed.sandbox || ['Cash', 'Pay later', 'Bank transfer'].includes(m))
            .map((m) => (
              <label key={m}>
                <input name="method" type="checkbox" defaultChecked={p.methods.includes(m)} value={m} /> {m}
              </label>
            ))}
        </div>
        <h3 className="font-semibold">Exchange rates per USD · zero disables currency</h3>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {Object.entries(p.rates)
            .filter(([k]) => k !== 'USD')
            .map(([k, v]) => (
              <Field
                title={k}
                key={k}
                type="number"
                step="any"
                min={0}
                required
                name={'fx-' + k}
                defaultValue={v}
              />
            ))}
        </div>
      </Action>
    </SurfaceCard>
  )
}
function Agents({ feed, run }: Props) {
  const [edit, setEdit] = useState<Partial<Agent>>()
  return (
    <SurfaceCard className="space-y-4">
      {edit ? (
        <Action run={run} op="agent" done={() => setEdit(undefined)} title="Save agent">
          <CardHeader
            title={edit.email ? 'Edit agent' : 'Authorise a sales agent'}
            subtitle="Access requires a verified KAPT sign-in with this email."
            action={
              <Button type="button" variant="ghost" onClick={() => setEdit(undefined)}>
                Cancel
              </Button>
            }
          />
          <div className={grid}>
            <Field required title="Name" name="name" defaultValue={edit.name} />
            <Field
              required
              type="email"
              title="Work email"
              name="email"
              defaultValue={edit.email}
              readOnly={!!edit.email}
            />
            <label className={label}>
              Exhibition
              <select className={options} required name="eventId" defaultValue={edit.eventId}>
                {feed.events.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.name}
                  </option>
                ))}
              </select>
            </label>
            <Field title="Hall" name="hall" defaultValue={edit.hall} />
            <label>
              <input name="managerRole" type="checkbox" defaultChecked={edit.managerRole} /> Sales Manager ·
              team performance only
            </label>
            <Field title="Team" name="team" defaultValue={edit.team} />
            <Field type="email" title="Manager work email" name="manager" defaultValue={edit.manager} />
            <Field
              title="Daily target"
              type="number"
              name="target"
              defaultValue={edit.target ?? 10}
              min={0}
              required
            />
            <Field
              title="Cash limit in USD"
              type="number"
              name="cashLimit"
              defaultValue={edit.cashLimit ?? 0}
              min={0}
              required
            />
            <Field
              title="Discount limit %"
              type="number"
              name="discount"
              defaultValue={edit.discount ?? 0}
              min={0}
              max={100}
              required
            />
            <Field
              title="Commission % · blank uses default"
              type="number"
              step="any"
              name="rate"
              defaultValue={edit.rate ?? ''}
              min={0}
              max={100}
            />
          </div>
          <label className="block">
            <input type="checkbox" name="active" defaultChecked={edit.active ?? true} /> Active · uncheck to
            suspend
          </label>
        </Action>
      ) : (
        <>
          <Button onClick={() => setEdit({})}>
            <Plus />
            Add agent
          </Button>
          {feed.team.map((a) => (
            <button
              key={a.email}
              className="block w-full break-words border-t border-border py-4 text-left"
              onClick={() => setEdit(a)}
            >
              <strong>
                {a.name} · {a.active ? 'Active' : 'Suspended'}
              </strong>
              <p>
                {a.email} · {a.team} · {a.manager}
              </p>
              <p>
                {feed.events.find((e) => e.id === a.eventId)?.name} · {a.hall} · Target {a.target}/day
              </p>
            </button>
          ))}
        </>
      )}
    </SurfaceCard>
  )
}
function Settlements({ feed, run, kind }: { feed: Feed; run: Run; kind: string }) {
  const remit = kind === 'remit'
  const pending = feed.sales.filter(
    (t) =>
      t.seller === feed.me?.email &&
      (remit
        ? t.method === 'Cash' && !t.remittance && !t.remitted
        : t.commissionState === 'Available' && !t.payout && t.commission > 0),
  )
  const rows = feed.settlements.filter((r) => r.op === kind)
  return (
    <SurfaceCard className="space-y-4">
      <CardHeader
        title={remit ? 'Cash reconciliation' : 'Payout requests'}
        subtitle={
          remit
            ? 'Full cash balance stays due until finance confirms receipt.'
            : 'Commissions are settled separately. Minimum ' + cash(feed.policy.minPayout * 100)
        }
      />
      {!feed.admin &&
        [...new Set(pending.map((t) => (remit ? t.currency : 'USD')))].map((currency) => {
          const amount = sum(
            pending.filter((t) => !remit || t.currency === currency),
            remit ? 'total' : 'commission',
          )
          return (
            <Action
              key={currency}
              op={kind}
              run={run}
              data={{ currency }}
              title={remit ? 'Remit cash' : 'Request payout'}
            >
              <strong>{cash(amount, currency)}</strong>
              <Select
                name="method"
                aria-label={kind + ' method'}
                values={
                  remit
                    ? ['Cash handover', 'M-Pesa deposit', 'Bank deposit', 'Bank transfer']
                    : ['M-Pesa', 'Bank transfer', 'PayPal', 'Airtel Money', 'Cash']
                }
              />
              <Field
                title={
                  remit
                    ? 'Handover or deposit reference'
                    : 'Destination reference · no passwords or card numbers'
                }
                required
                name="details"
              />
            </Action>
          )
        })}
      {!pending.length && !rows.length && <p>No transactions to reconcile.</p>}
      {rows.map((r) => (
        <div className="space-y-2 border-t border-border py-3 break-words" key={r.id}>
          <strong>
            {cash(r.amount, r.currency)} · {r.status}
          </strong>
          <p>
            {r.agent} · {date(r.created)} · {r.method} · {r.details}
          </p>
          {feed.admin && r.status === 'Pending' && (
            <Action
              op={remit ? 'approve' : 'payout'}
              run={run}
              data={{ id: r.id }}
              title={remit ? 'Confirm receipt' : 'Confirm payout sent'}
            >
              <Field title="Finance reference" required name="reference" />
            </Action>
          )}
        </div>
      ))}
    </SurfaceCard>
  )
}
function Summary({ rows }: { rows: Client[] }) {
  const paid = rows.filter((t) => t.paid),
    revenue = sum(paid, 'usd'),
    earned = sum(paid, 'commission')
  return (
    <Metrics
      items={{
        Registrations: rows.length,
        'Registered today': rows.filter((t) => t.created >= today()).length,
        Activated: paid.filter((t) => t.activated).length,
        'Commission payable': cash(
          sum(
            paid.filter((t) => t.commissionState === 'Available'),
            'commission',
          ),
        ),
        Outstanding: cash(
          sum(
            rows.filter((t) => ['Unpaid', 'Awaiting verification'].includes(t.status)),
            'usd',
          ),
        ),
        'Paying clients': paid.filter((x) => x.usd).length,
        Conversion: Math.round((100 * paid.length) / (rows.length || 1)) + '%',
        Revenue: cash(revenue),
        Commissions: cash(earned),
        'Net before costs': cash(revenue - earned),
        'Cash collected': cash(
          sum(
            rows.filter((t) => t.method === 'Cash'),
            'usd',
          ),
        ),
        'Cash outstanding': cash(
          sum(
            rows.filter((t) => t.method === 'Cash' && !t.remitted),
            'usd',
          ),
        ),
        'Paid commissions': cash(
          sum(
            rows.filter((t) => t.commissionState === 'Paid'),
            'commission',
          ),
        ),
        'Refunds and disputes': rows.filter((t) => ['Disputed', 'Refunded'].includes(t.status)).length,
      }}
    />
  )
}
function Admin({
  feed,
  run,
  page,
  eventId,
  setEvent,
  open,
}: Props & { page: string; eventId: string; setEvent: (id: string) => void; open: (id: string) => void }) {
  const [filters, set] = useState<Record<string, string>>({})
  const rows = feed.sales.filter(
    (t) =>
      (!eventId || t.eventId === eventId) &&
      Object.entries(filters).every(
        ([k, v]) =>
          !v ||
          (k === 'date' ? new Date(t.created).toISOString().slice(0, 10) === v : t[k as keyof Client] === v),
      ),
  )
  const settings = ['Discounts & promotions', 'Sales settings'].includes(page)
  if (['Sales agents', 'Exhibition assignments', 'Sales targets', 'Sales teams'].includes(page))
    return <Agents feed={feed} run={run} />
  if (page === 'Exhibitions & maps') return <Independent feed={feed} run={run} />
  if (page === 'Payout requests' || page === 'Cash reconciliation')
    return <Settlements feed={feed} run={run} kind={page === 'Payout requests' ? 'withdraw' : 'remit'} />
  function report() {
    const fields = [
      'receipt',
      'event',
      'company',
      'stand',
      'seller',
      'status',
      'method',
      'currency',
      'total',
      'usd',
      'commission',
      'commissionState',
      'created',
    ] as const
    const csv = [
      fields.join(','),
      ...rows.map((t) =>
        fields
          .map((k) => {
            const value = String(
              k === 'total'
                ? t.total / scale(t.currency)
                : k === 'usd' || k === 'commission'
                  ? t[k] / 100
                  : k === 'created'
                    ? date(t.created)
                    : (t[k] ?? ''),
            )
            return '"' + (/^[\s=+@-]/.test(value) ? "'" : '') + value.replaceAll('"', '""') + '"'
          })
          .join(','),
      ),
    ].join('\n')
    download(new Blob([csv], { type: 'text/csv' }), 'kapt-sales.csv')
  }
  return (
    <>
      <SurfaceCard className="space-y-3">
        <select
          className={options}
          aria-label="Exhibition"
          value={eventId}
          onChange={(e) => setEvent(e.target.value)}
        >
          <option value="">{settings ? 'Global defaults' : 'All exhibitions'}</option>
          {feed.events.map((e) => (
            <option key={e.id} value={e.id}>
              {e.name}
            </option>
          ))}
        </select>
        {!settings && (
          <>
            <div className="grid gap-2 sm:grid-cols-3">
              {(['seller', 'country', 'method', 'currency'] as const).map((k) => (
                <select
                  key={k}
                  aria-label={k}
                  value={filters[k] || ''}
                  className={options}
                  onChange={(e) => set({ ...filters, [k]: e.target.value })}
                >
                  <option value="">Any {k}</option>
                  {[...new Set(feed.sales.map((t) => t[k]).filter(Boolean))].map((v) => (
                    <option key={v}>{v}</option>
                  ))}
                </select>
              ))}
              <Input
                type="date"
                aria-label="Registration date UTC"
                value={filters.date || ''}
                onChange={(e) => set({ ...filters, date: e.target.value })}
              />
              <Button onClick={report}>
                <Download size={16} />
                Export CSV
              </Button>
            </div>
          </>
        )}
      </SurfaceCard>
      {settings ? (
        <Settings key={eventId + JSON.stringify(feed.policy)} feed={feed} run={run} />
      ) : (
        <>
          <Summary rows={rows} />
          {page === 'Sales overview' && (
            <Performance
              stats={feed.team
                .filter((a) => !a.managerRole)
                .map((a) => ({ ...a, records: rows.filter((t) => t.seller === a.email) }))}
            />
          )}
          {['Sales overview', 'Sales reports', 'Sales leaderboard'].includes(page) && (
            <div className={grid}>
              {(['seller', 'event', 'method'] as const).map((k) => (
                <SurfaceCard key={k} className="space-y-3">
                  <h3>Revenue by {k}</h3>
                  {[...new Set(rows.map((t) => t[k]))]
                    .map((v) => ({
                      v,
                      total: sum(
                        rows.filter((t) => t.paid && t[k] === v),
                        'usd',
                      ),
                    }))
                    .sort((a, b) => b.total - a.total)
                    .map((x) => (
                      <p key={x.v} className="flex justify-between gap-2">
                        <span className="min-w-0 break-words">{x.v}</span>
                        <strong>{cash(x.total)}</strong>
                      </p>
                    ))}
                </SurfaceCard>
              ))}
            </div>
          )}
          {page === 'Commissions' ? (
            <SurfaceCard>
              {rows.map((t) => (
                <p key={t.id} className="py-3">
                  {t.company} · {t.seller} · {cash(t.commission)} · {t.commissionState}
                </p>
              ))}
            </SurfaceCard>
          ) : (
            <Directory rows={rows} open={open} />
          )}
          {page === 'Transactions' && (
            <SurfaceCard>
              <h3>Latest activity</h3>
              {feed.audit.map((item, i) => (
                <p className="break-words border-b border-border py-3" key={i}>
                  {date(item.at)} · {item.email} · {item.op} · {item.target}
                </p>
              ))}
            </SurfaceCard>
          )}
        </>
      )}
    </>
  )
}

function Earnings({ feed, run }: Props) {
  const paid = feed.sales.filter((t) => t.paid && t.seller === feed.me.email)
  const [days, setDays] = useState('7 days')
  const period = Number(days.split(' ')[0])
  const bars = Array.from({ length: period }, (_, i) => {
    const start = new Date(today())
    start.setDate(start.getDate() + i - period + 1)
    return {
      label: start.toLocaleDateString(),
      value: sum(
        paid.filter((t) => new Date(t.paidAt).toDateString() === start.toDateString()),
        'commission',
      ),
    }
  })
  const month = new Date()
  month.setDate(1)
  month.setHours(0, 0, 0, 0)
  const since = (n: number) =>
    cash(
      sum(
        paid.filter((t) => t.paidAt >= n),
        'commission',
      ),
    )
  return (
    <>
      <Metrics
        items={{
          'Accounts created': feed.sales.filter((t) => t.seller === feed.me.email).length,
          Activated: paid.filter((t) => t.activated).length,
          'Paying clients': paid.filter((t) => t.usd).length,
          Conversion:
            Math.round(
              (100 * paid.filter((t) => t.usd).length) /
                (feed.sales.filter((t) => t.seller === feed.me.email).length || 1),
            ) + '%',
          Sales: cash(sum(paid, 'usd')),
          Today: since(today()),
          'Last 7 days': since(today() - 6 * 86400000),
          'This month': since(month.getTime()),
          Lifetime: since(0),
          Available: cash(
            sum(
              paid.filter((t) => t.commissionState === 'Available'),
              'commission',
            ),
          ),
          Pending: cash(
            sum(
              paid.filter((t) => t.commissionState.startsWith('Awaiting')),
              'commission',
            ),
          ),
          Paid: cash(
            sum(
              paid.filter((t) => t.commissionState === 'Paid'),
              'commission',
            ),
          ),
          'Cash remitted': cash(
            sum(
              paid.filter((t) => t.remitted),
              'usd',
            ),
          ),
          'Cash due': cash(
            sum(
              paid.filter((t) => t.method === 'Cash' && !t.remitted),
              'usd',
            ),
          ),
        }}
      />
      <SurfaceCard className="space-y-4">
        <CardHeader title="Daily commissions" />
        <Select
          aria-label="Period"
          value={days}
          onChange={(e) => setDays(e.target.value)}
          values={['7 days', '30 days']}
        />
        <div className="flex h-28 items-end gap-2">
          {bars.map((b) => (
            <div
              key={b.label}
              tabIndex={0}
              title={b.label + ' · ' + cash(b.value)}
              aria-label={b.label + ' · ' + cash(b.value)}
              className="min-h-1 flex-1 rounded-sm bg-primary"
              style={{ height: (100 * b.value) / Math.max(1, ...bars.map((x) => x.value)) + '%' }}
            />
          ))}
        </div>
        <div className="flex justify-between text-sm">
          <span>{bars[0].label}</span>
          <span>Today</span>
        </div>
      </SurfaceCard>
      <SurfaceCard className="space-y-3">
        <CardHeader
          title="Commission history"
          subtitle={
            'Current rate ' + (feed.me.rate ?? feed.policy.commission) + '% · Daily target ' + feed.me.target
          }
        />
        {paid.map((t) => (
          <p key={t.id}>
            {t.company || t.event} · {cash(t.commission)} · {t.commissionState}
          </p>
        ))}
      </SurfaceCard>
      <SurfaceCard className="space-y-3">
        <CardHeader title="Exhibition leaderboard" subtitle="Paying exhibitors at your assigned event" />
        {feed.leaderboard.map((row, i) => (
          <div key={i} className="flex justify-between">
            <span>
              {i + 1}. {row.name}
            </span>
            <strong>{row.count}</strong>
          </div>
        ))}
      </SurfaceCard>
      <Settlements feed={feed} run={run} kind="remit" />
      <Settlements feed={feed} run={run} kind="withdraw" />
    </>
  )
}
function HomePanel({
  feed,
  event,
  run,
  register,
  shortcut,
  open,
}: Props & {
  shortcut: (page: string, filter?: string) => void
  open: (id: string) => void
  event: EventInfo
  register: (s: string) => void
}) {
  const a = feed.me,
    rows = feed.sales.filter((t) => t.seller === a.email && t.eventId === event.id),
    paid = rows.filter((t) => t.paid)
  const day = rows.filter((t) => t.created >= today())
  const payments = paid.filter((t) => t.paidAt >= today() && t.usd > 0)
  const count = payments.length
  const recent = feed.sales
    .filter((t) => t.agent === a.email && t.eventId === event.id)
    .sort((a, b) => b.created - a.created)
    .slice(0, 4)
  return (
    <>
      <SurfaceCard className="space-y-3">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div className="space-y-2">
            <h2 className="text-xl font-semibold">{event.name}</h2>
            <p className="flex items-center gap-2">
              <MapPin size={17} />
              {event.venue} · {a.hall}
            </p>
            <p className="flex items-center gap-2 text-sm text-muted-foreground">
              <CalendarDays size={17} />
              {event.startDate} – {event.endDate}
            </p>
          </div>
          <Button size="lg" className="min-h-14 w-full text-base md:w-auto" onClick={() => register('')}>
            <Plus />
            Register New Client
          </Button>
        </div>
        <div className="flex justify-between text-sm">
          <span>
            Daily target · {count} of {a.target}
          </span>
          <strong>{a.target ? Math.round((count * 100) / a.target) + '%' : 'No target'}</strong>
        </div>
        {a.target>0&&<Progress
          aria-label="Daily sales target"
          className="h-2 [&>div]:bg-[var(--ds-accent)]"
          value={Math.min(100,100*count/a.target)}
        />}
      </SurfaceCard>
      <Metrics
        items={{
          'Registered today': day.length,
          'Activated today': paid.filter((t) => t.activated >= today()).length,
          'Pending activation': day.filter((t) => !t.activated && t.paid).length,
          'Revenue today':
            Array.from(new Set(payments.map((t) => t.currency)))
              .map((c) =>
                cash(
                  sum(
                    payments.filter((t) => t.currency === c),
                    'total',
                  ),
                  c,
                ),
              )
              .join(' · ') || cash(0),
        }}
      />
      <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
        {['My Clients', 'Pending Activations', 'My QR Codes', 'My Earnings'].map((name, i) => (
          <Button
            key={name}
            className="min-h-12 whitespace-normal"
            variant="secondary"
            onClick={() =>
              shortcut(
                i === 3 ? 'Earnings' : 'Clients',
                ['All clients', 'Awaiting activation', 'My QR codes'][i],
              )
            }
          >
            {name}
          </Button>
        ))}
      </div>
      <SurfaceCard className="space-y-3">
        <CardHeader title="Recent registrations" />
        {!recent.length && <p>No clients registered yet.</p>}
        {recent.map((t) => (
          <button
            className="flex min-h-11 w-full items-center justify-between gap-2 text-left"
            key={t.id}
            onClick={() => open(t.id)}
          >
            <span className="min-w-0 break-words">
              {t.company}
              <small className="block">
                {t.stand} · {t.status}
              </small>
            </span>
            <ChevronRight />
          </button>
        ))}
      </SurfaceCard>
      <Coverage eventId={event.id} run={run} feed={feed} register={register} />
    </>
  )
}
function Board() {
  const { user, authReady, signInWithGoogle, refreshProfile } = useAuth()
  const [hash, setHash] = useState(location.hash),
    [feed, setFeed] = useState<Feed>(),
    [error, setError] = useState(''),
    [status, setStatus] = useState('')
  const [eventId, setEvent] = useState(''),
    [selected, setSelected] = useState(''),
    [collect, setCollect] = useState(''),
    [stand, setStand] = useState('')
  const [version, setVersion] = useState(0)
  const [filter, setFilter] = useState('All clients')
  const activation = hash.startsWith('#sales/activate/')
  const uid = user?.uid
  const revision = useRef(0)
  const reload = async () => {
    const n = ++revision.current
    try {
      const next = await api<Feed>('list', { eventId })
      if (n === revision.current) {
        setFeed(next)
        setError('')
      }
    } catch (e) {
      if (n === revision.current) {
        setError(message(e))
        if (navigator.onLine) setFeed(undefined)
      }
    }
  }
  useEffect(() => {
    const sync = () => {
      setHash(location.hash)
      setSelected('')
      setStatus('')
    }
    window.addEventListener('hashchange', sync)
    return () => window.removeEventListener('hashchange', sync)
  }, [])
  useEffect(() => {
    if (!uid || activation) return
    void reload()
    const timer = setInterval(
      () => {
        if (navigator.onLine && (salesRole || !document.hidden)) void reload()
      },
      salesRole ? 5500 : 45000,
    )
    const online = () => void reload()
    window.addEventListener('online', online)
    return () => {
      revision.current++
      clearInterval(timer)
      window.removeEventListener('online', online)
    }
  }, [uid, eventId, activation])
  useEffect(() => {
    if (!feed || activation) return
    let fallback: number | undefined
    const stop = onSnapshot(
      doc(db, 'salesSignals', 'updates'),
      (s) => {
        if (!s.metadata.fromCache) void reload()
      },
      () => {
        fallback = window.setInterval(() => {
          if (navigator.onLine && !document.hidden) void reload()
        }, 5000)
      },
    )
    return () => {
      stop()
      window.clearInterval(fallback)
    }
  }, [uid, !!feed, eventId, activation])
  const run: Run = async (op, data = {}) => {
    const result = await api<Result>(op, { key: crypto.randomUUID(), ...data })
    if (op !== 'check' && op !== 'activate') {
      await reload()
      setStatus(op === 'register' || op === 'collect' ? 'Registration saved' : 'Changes saved')
    }
    return result
  }
  if (!authReady) return <Skeleton className="h-20" />
  if (!user)
    return (
      <SurfaceCard className="space-y-4">
        <CardHeader
          title={activation ? 'Activate your exhibitor workspace' : 'KAPT Sales'}
          subtitle={activation ? 'Use your registered email.' : 'Use your authorised work account.'}
        />
        <Button onClick={() => void signInWithGoogle()}>Sign in with Google</Button>
      </SurfaceCard>
    )
  if (activation) {
    const [, , id, token] = hash.split('/')
    return (
      <SurfaceCard className="space-y-4">
        <CardHeader
          title="Activate your exhibitor workspace"
          subtitle="This invitation works once. Only continue if you are the intended recipient."
        />
        <Action
          run={run}
          op="activate"
          data={{ id, token }}
          title="Activate account"
          done={async () => {
            await refreshProfile()
            history.replaceState(
              null,
              '',
              location.pathname +
                '?workspace=' +
                id +
                (salesRole ? '&salesLocal=buyer' : '') +
                '#exhibitor/overview',
            )
            window.dispatchEvent(new Event('hashchange'))
          }}
        >
          <Field
            title="Temporary password (only if issued)"
            name="passcode"
            type="password"
            autoComplete="one-time-code"
          />
        </Action>
      </SurfaceCard>
    )
  }
  if (!feed)
    return error ? (
      <SurfaceCard>
        <p role="alert">{error}</p>
        <Button onClick={() => void reload()}>Retry</Button>
      </SurfaceCard>
    ) : (
      <Skeleton className="h-24" />
    )
  if (feed.manager)
    return (
      <>
        <StaffNavigation
          pages={['Team performance']}
          current="Team performance"
          icon={() => Users}
          go={() => window.scrollTo(0, 0)}
        />
        <CardHeader title="Sales Manager" subtitle={feed.me.name + ' · Assigned team performance'} />
        <Performance run={run} stats={feed.stats} />
      </>
    )
  const { admin, me } = feed
  const pages = admin ? salesPages : sellerPages
  const pageIcons = admin
    ? [
        LayoutDashboard,
        Users,
        MapIcon,
        UsersRound,
        Contact,
        CalendarCheck,
        Receipt,
        Wallet,
        HandCoins,
        BadgeDollarSign,
        Target,
        Trophy,
        Percent,
        ChartColumn,
        SettingsIcon,
      ]
    : icons
  const page = pages.find((name) => salesPath(name) === hash) || pages[0]
  const current = feed.sales.find((t) => t.id === selected)
  const event = feed.events.find((e) => e.id === me?.eventId)
  const go = (p: string) => {
    setSelected('')
    setCollect('')
    setStand('')
    setStatus('')
    setFilter('All clients')
    window.scrollTo(0, 0)
    location.hash = salesPath(p)
  }
  const open = (id: string) => {
    setSelected(id)
    window.scrollTo(0, 0)
  }
  const register = (stand: string) => {
    go('Register')
    setStand(stand)
    setVersion((v) => v + 1)
  }
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <StaffNavigation
          pages={pages}
          current={page}
          go={go}
          icon={(name) => pageIcons[pages.indexOf(name)] || Home}
        />
        <h1 className="text-2xl font-semibold">
          {current
            ? 'Client details'
            : page === 'Home'
              ? (new Date().getHours() < 12
                  ? 'Good morning, '
                  : new Date().getHours() < 18
                    ? 'Good afternoon, '
                    : 'Good evening, ') + me.name.split(' ')[0]
              : page}
        </h1>
        {admin && (
          <select
            className={options + ' sm:max-w-64'}
            aria-label="Sales Management"
            value={page}
            onChange={(e) => go(e.target.value)}
          >
            {pages.map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
        )}
      </div>

      {error && <p role="alert">{error}</p>}
      {status && (
        <p role="status" className="flex items-center gap-2 font-medium">
          <CheckCircle size={16} />
          {status}
        </p>
      )}
      {current ? (
        <>
          <Button
            variant="ghost"
            onClick={() => {
              setSelected('')
              setStatus('')
            }}
          >
            <ArrowLeft />
            Back
          </Button>
          <Detail
            key={current.id}
            t={current}
            feed={feed}
            run={run}
            again={() => register('')}
            collect={() => {
              go('Register')
              setCollect(current.id)
            }}
          />
        </>
      ) : admin ? (
        <Admin
          page={page}
          feed={feed}
          run={run}
          eventId={eventId}
          setEvent={(id) => {
            setFeed(undefined)
            setEvent(id)
          }}
          open={open}
        />
      ) : !event ? (
        <EmptyState title="No assigned exhibition" />
      ) : page === 'Home' ? (
        <HomePanel
          open={open}
          shortcut={(p, f) => {
            go(p)
            if (f) setFilter(f)
          }}
          feed={feed}
          run={run}
          event={event}
          register={register}
        />
      ) : page === 'Register' ? (
        <Registration
          key={version}
          event={event}
          stand={stand}
          feed={feed}
          run={run}
          existing={feed.sales.find((t) => t.id === collect)}
          finish={open}
        />
      ) : page === 'Clients' ? (
        <Directory
          key={filter}
          initial={filter}
          rows={feed.sales.filter((t) => t.agent === me.email)}
          open={open}
        />
      ) : page === 'Earnings' ? (
        <Earnings feed={feed} run={run} />
      ) : (
        <SurfaceCard className="space-y-3">
          <CardHeader title={me.name} subtitle={me.email} />
          <p>
            {me.team} · {me.manager}
          </p>
          <p>
            {event.name} · {me.hall}
          </p>
          <p>
            Commission {me.rate ?? feed.policy.commission}% · Cash limit {cash(me.cashLimit * 100)}
          </p>
        </SurfaceCard>
      )}
      {!admin && (
        <nav
          aria-label="Sales agent"
          className="md:hidden fixed bottom-4 left-1/2 z-40 flex w-[calc(100%-1rem)] max-w-lg -translate-x-1/2 justify-around rounded-full border border-border bg-card p-2 shadow-lg"
        >
          {sellerPages.map((p, i) => {
            const Icon = icons[i]
            return (
              <button
                key={p}
                aria-current={page === p ? 'page' : undefined}
                onClick={() => go(p)}
                className={
                  'flex min-h-12 min-w-0 flex-1 flex-col items-center justify-center gap-2 rounded-full text-xs font-medium transition-transform motion-safe:active:scale-95 ' +
                  (i === 2
                    ? ' -mt-4 bg-[var(--ds-accent)] text-white shadow-lg shadow-blue-600/30 ring-2 ring-white/30 backdrop-blur-md'
                    : page === p
                      ? ' text-primary'
                      : ' text-muted-foreground')
                }
              >
                <Icon size={19} />
                {p}
              </button>
            )
          })}
        </nav>
      )}
    </>
  )
}
export default function Sales() {
  const { user } = useAuth()
  const activation = location.hash.startsWith('#sales/activate/')
  return (
    <StaffShell
      role="sales"
      standalone={activation || salesRole === 'buyer'}
      preview={
        localCareEnabled &&
        !activation && (
          <nav aria-label="Sales preview" className="flex flex-wrap items-center gap-2 text-sm">
            <strong title="No real payments or email">Test data only</strong>
            {(['seller', 'lead', 'admin'] as const).map((key, i) => (
              <a
                key={key}
                aria-current={salesRole === key ? 'page' : undefined}
                className="rounded-full px-3 py-2 hover:underline aria-[current=page]:bg-primary aria-[current=page]:text-primary-foreground"
                href={'/?salesLocal=' + key + '#sales/' + ['home', 'team', 'sales-overview'][i]}
              >
                {['Agent', 'Manager', 'Admin'][i]}
              </a>
            ))}
          </nav>
        )
      }
    >
      <Board key={user?.uid} />
    </StaffShell>
  )
}
type Pin = { stand: string; x: number; y: number }
type Plan = { version: string; image: string; pins: Pin[] }
const standKey = (s: string) =>
  s
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]/gu, '')
function Coverage({
  feed,
  run,
  eventId,
  register,
}: {
  feed: Feed
  run: Run
  eventId: string
  register?: (s: string) => void
}) {
  const [plan, set] = useState<Plan>({ version: '', image: '', pins: [] })
  const [query, search] = useState(''),
    [stand, choose] = useState(''),
    [error, warn] = useState('')
  const [zoom, magnify] = useState(false),
    [dirty, change] = useState(false)
  const admin = feed.admin
  useEffect(() => {
    if (!feed.planVersion || dirty) return
    let cancel = false
    api<Plan>('map', { eventId }).then(
      (p) => {
        if (!cancel) set(p)
      },
      (e) => {
        if (!cancel) warn(message(e))
      },
    )
    return () => {
      cancel = true
    }
  }, [feed.planVersion, dirty, eventId])
  const update = (fields: Partial<Plan>) => {
    set({ ...plan, ...fields })
    change(true)
    warn('')
  }
  async function upload(file: File) {
    try {
      if (file.size > 16000000) throw Error('Use an image smaller than 16 MB')
      const bitmap = await createImageBitmap(file)
      const canvas = document.createElement('canvas')
      const ratio = Math.min(1, 1800 / Math.max(bitmap.width, bitmap.height))
      canvas.width = bitmap.width * ratio
      canvas.height = bitmap.height * ratio
      const ctx = canvas.getContext('2d')!
      ctx.fillStyle = 'white'
      ctx.fillRect(0, 0, canvas.width, canvas.height)
      ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
      bitmap.close()
      const image = canvas.toDataURL('image/jpeg', 0.82)
      if (image.length > 700000) throw Error('Use a smaller or simpler floor plan')
      update({ image })
    } catch (e) {
      warn(message(e))
    }
  }
  const records = new Map(feed.coverage.map((r) => [standKey(r.stand), r]))
  const status = (s: string) => records.get(standKey(s))?.status || 'Not approached'
  const stands = new Map([...plan.pins, ...feed.coverage].map((p) => [standKey(p.stand), p.stand]))
  const list = [...stands.values()]
    .filter((s) => standKey(s).includes(standKey(query)))
    .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))
  const selected = records.get(standKey(stand))
  function place(x: number, y: number) {
    if (!standKey(stand)) {
      warn('Enter a stand number first')
      return
    }
    update({
      pins: [
        ...plan.pins.filter((p) => standKey(p.stand) !== standKey(stand)),
        { stand: stand.trim(), x, y },
      ],
    })
    choose('')
  }
  return (
    <SurfaceCard className="space-y-4">
      <CardHeader
        title={admin ? 'Exhibition floor plan' : plan.image ? 'Stand coverage' : 'Stand directory'}
        subtitle={
          admin
            ? 'Upload a plan, enter a stand number and tap its position. Select an existing pin to move it.'
            : 'Select a stand to record a visit or start registration.'
        }
      />
      {admin && (
        <label className={label}>
          Floor plan image
          <input
            className="w-full min-w-0"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={(e) => {
              const f = e.target.files?.[0]
              if (f) void upload(f)
            }}
          />
        </label>
      )}
      {admin && (
        <Field title="Stand number" value={stand} maxLength={32} onChange={(e) => choose(e.target.value)} />
      )}
      {plan.image && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span>{plan.pins.length} stands marked</span>
            <Button variant="secondary" onClick={() => magnify(!zoom)}>
              {zoom ? 'Fit plan' : 'Zoom in'}
            </Button>
          </div>
          <div className="overflow-auto rounded-xl bg-secondary">
            <div className={'relative ' + (zoom ? 'w-[200%]' : 'w-full')}>
              <img
                className={'block w-full ' + (admin ? 'cursor-crosshair' : '')}
                alt="Exhibition floor plan"
                src={plan.image}
                onClick={(e) => {
                  if (admin) {
                    const r = e.currentTarget.getBoundingClientRect()
                    place((100 * (e.clientX - r.left)) / r.width, (100 * (e.clientY - r.top)) / r.height)
                  }
                }}
              />
              {plan.pins.map((p) => (
                <button
                  key={p.stand}
                  aria-label={p.stand + ' · ' + status(p.stand)}
                  onClick={() => {
                    choose(p.stand)
                    if (!admin && !records.get(standKey(p.stand))?.sale) register?.(p.stand)
                  }}
                  style={{
                    left: 'clamp(20px,' + p.x + '%,100% - 20px)',
                    top: 'clamp(20px,' + p.y + '%,100% - 20px)',
                  }}
                  className={
                    'absolute flex size-10 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full focus-visible:ring-2 ' +
                    (stand === p.stand ? 'ring-2 ring-primary' : '')
                  }
                >
                  <span
                    className={
                      'rounded-full border-2 border-white px-2 py-1 text-xs font-semibold shadow ' +
                      colors[status(p.stand)] +
                      (['Not approached', 'Interested', 'Paid', 'Awaiting payment'].includes(status(p.stand))
                        ? ' text-black'
                        : ' text-white')
                    }
                  >
                    {p.stand}
                  </span>
                </button>
              ))}
            </div>
          </div>
          <div className="flex flex-wrap gap-3 text-xs">
            {Object.entries(colors).map(([s, c]) => (
              <span key={s}>
                <span className={'mr-1 inline-block size-2 rounded-full ' + c} />
                {s}
              </span>
            ))}
          </div>
          {admin && (
            <>
              <details>
                <summary>Position by percentage</summary>
                <form
                  className={grid}
                  onSubmit={(e) => {
                    e.preventDefault()
                    const fd = new FormData(e.currentTarget)
                    place(Number(fd.get('x')), Number(fd.get('y')))
                  }}
                >
                  {['x', 'y'].map((k) => (
                    <Field
                      key={k}
                      title={k.toUpperCase() + ' %'}
                      name={k}
                      required
                      type="number"
                      min={0}
                      max={100}
                      step="any"
                    />
                  ))}
                  <Button type="submit">Place pin</Button>
                </form>
              </details>
              {plan.pins.some((p) => p.stand === stand) && (
                <Button
                  variant="secondary"
                  onClick={() => {
                    update({ pins: plan.pins.filter((p) => p.stand !== stand) })
                    choose('')
                  }}
                >
                  Remove pin
                </Button>
              )}
              {dirty && (
                <Action
                  op="plan"
                  run={run}
                  data={{ eventId, ...plan }}
                  title="Save floor plan"
                  done={() => change(false)}
                />
              )}
            </>
          )}
        </>
      )}
      {error && <p role="alert">{error}</p>}
      {!admin && (
        <>
          <Field title="Stand" value={stand} maxLength={32} onChange={(e) => choose(e.target.value)} />
          {selected && (
            <p>
              {selected.status} · {selected.agent}
            </p>
          )}
          {!selected?.sale && standKey(stand) && (
            <>
              <Action run={run} op="coverage" title="Update stand" data={{ stand }} done={() => choose('')}>
                <Select
                  key={stand}
                  name="status"
                  aria-label="Stand status"
                  values={states}
                  defaultValue={selected?.status || 'Approached'}
                />
              </Action>
              <Button onClick={() => register?.(stand)}>Register at {stand}</Button>
            </>
          )}
        </>
      )}
      <Input
        type="search"
        aria-label="Search stands"
        placeholder="Search stands"
        value={query}
        onChange={(e) => search(e.target.value)}
      />
      <div className={grid}>
        {list.map((s) => (
          <Button key={s} variant="secondary" onClick={() => choose(s)}>
            <span className={'size-3 rounded-full ' + colors[status(s)]} />
            {s} · {status(s)}
          </Button>
        ))}
      </div>
      {query && !list.length && <p>No matching stands</p>}
    </SurfaceCard>
  )
}
function Independent({ feed, run }: Props) {
  const [eventId, choose] = useState('')
  return (
    <>
      <SurfaceCard>
        <Action op="exhibition" title="Create independent exhibition" run={run} done={(r) => choose(r.id!)}>
          <CardHeader
            title="Independent exhibition"
            subtitle="Confirm venue permission before approaching exhibitors. Organiser reporting is off."
          />
          <div className={grid}>
            {['name', 'venue', 'city', 'country', 'industry', 'startDate', 'endDate'].map((k, i) => (
              <Field
                key={k}
                name={k}
                title={
                  ['Exhibition name', 'Venue', 'City', 'Country', 'Industry', 'Start date', 'End date'][i]
                }
                required={k !== 'industry'}
                type={i > 4 ? 'date' : 'text'}
              />
            ))}
          </div>
        </Action>
      </SurfaceCard>
      <label className={label}>
        Coverage by exhibition
        <select className={options} value={eventId} onChange={(e) => choose(e.target.value)}>
          <option value="">Select exhibition</option>
          {feed.events.map((e) => (
            <option key={e.id} value={e.id}>
              {e.name}
            </option>
          ))}
        </select>
      </label>
      {eventId && <EventCoverage key={eventId} eventId={eventId} run={run} />}
    </>
  )
}
function EventCoverage({ eventId, run }: { eventId: string; run: Run }) {
  const [local, set] = useState<Feed>(),
    [error, warn] = useState('')
  const refresh = () => api<Feed>('list', { eventId }).then(set, (e) => warn(message(e)))
  useEffect(() => {
    void refresh()
    return onSnapshot(
      doc(db, 'salesSignals', 'updates'),
      () => void refresh(),
      () => warn('Live updates unavailable'),
    )
  }, [eventId])
  return (
    <>
      {error && <p role="alert">{error}</p>}
      {local && (
        <Coverage
          eventId={eventId}
          feed={local}
          run={async (op, d) => {
            const result = await run(op, d)
            await refresh()
            return result
          }}
        />
      )}
    </>
  )
}

function Performance({ stats, run }: { stats: Stats[]; run?: Run }) {
  const [selected, select] = useState('')
  return (
    <SurfaceCard className="space-y-3">
      <CardHeader
        title="Sales performance"
        subtitle={stats.filter((x) => x.active).length + ' active · ' + stats.length + ' agents'}
      />
      {stats.map((x) => {
        const paid = x.records.filter((t) => t.paid && t.usd > 0)
        return (
          <div key={x.email}>
            <button
              className="flex w-full min-h-12 flex-wrap justify-between gap-2 text-left"
              aria-expanded={selected === x.email}
              onClick={() => select(selected === x.email ? '' : x.email)}
            >
              <strong>
                {x.name} · {x.team}
              </strong>
              <span>
                {x.records.length} registered · {paid.length} paid ·{' '}
                {Math.round((100 * paid.length) / (x.records.length || 1))}%
              </span>
            </button>
            {selected === x.email && (
              <div className="space-y-2 rounded-xl bg-secondary p-3">
                {run && x.active && (
                  <Action title="Update target" run={run} op="teamTarget" data={{ agent: x.email }}>
                    <Field
                      title="Daily paying client target"
                      required
                      type="number"
                      name="target"
                      min={0}
                      max={10000}
                      defaultValue={x.target}
                    />
                  </Action>
                )}
                <p>
                  Daily target {x.target} · {cash(paid.reduce((n, t) => n + t.usd, 0))} total
                </p>
                {[...x.records]
                  .sort((a, b) => b.created - a.created)
                  .map((t, i) => (
                    <p key={i}>
                      {date(t.created)} · {t.event} · {t.status} · {cash(t.usd)}
                    </p>
                  ))}
              </div>
            )}
          </div>
        )
      })}
    </SurfaceCard>
  )
}
