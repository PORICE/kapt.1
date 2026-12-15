import {AmountInput} from '@/components/AmountInput'
import {ExclusivesStore, type Rentals} from './ExclusivesStore'
import { CardGridSkeleton, ListSkeleton } from './Skeletons'
import {useDraft} from './useDraft'
import {RecordList} from '@/components/RecordList'
import { MovingRow } from '@/components/motion/MovingRow'
import { ChoicePicker } from '@/components/ui/choice-picker'
import { useId } from 'react'
import {serviceProfile} from './ServiceGallery'
import { Checkbox } from '@/components/ui/checkbox'
import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/components/ui/input';
import { notify, useConfirm } from '../design-system/components/Feedback';
import { getErrorMessage } from '../utils/errors';
import { formatMoneyCode } from '../utils/format';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import { onSnapshot } from 'firebase/firestore';
import type { Query } from 'firebase/firestore';
import { Inbox, CheckCircle2, AlertTriangle } from 'lucide-react';
import { EmptyState, ErrorState, Skeleton, Button, CardHeader, SemanticStatus, SurfaceCard } from '../design-system/components/Primitives';
import type { UserProfile } from '../firebase/authContext';
import type { ExhibitorWorkspace } from '../firebase/kaptService';
import {
  adminServiceRequestsQuery,
  createServiceQuoteRequest,
  exhibitorServiceRequestsQuery,
  providerServiceRequestsQuery,
  saveServiceListing,
  SERVICE_CATEGORIES,
  serviceListingsQuery,
  serviceProvidersQuery,
  submitServiceQuote,
  withdrawServiceQuoteRequest,
} from '../firebase/marketplaceService';
import type { ServiceCategory, ServiceListing, ServiceQuoteRequest } from '../firebase/marketplaceService';

const fieldClass = 'min-h-11 w-full rounded-lg border border-border bg-card px-4 py-2 text-sm font-normal text-foreground';
const labelClass = 'grid min-w-0 gap-2 text-sm font-medium text-muted-foreground';
const mutedClass = 'text-sm text-muted-foreground';

type Feed<T> = { state: 'loading' } | { state: 'error'; message: string; retry: () => void } | { state: 'ready'; records: T[] };

function useFeed<T>(source: Query, enabled = true): Feed<T> {
  const [result, setResult] = useState<{ source: Query; feed: Feed<T> }>();

  const [attempt, setAttempt] = useState(0);
  function retry() {
    setResult(undefined);
    setAttempt(value => value + 1);
  }

  useEffect(() => !enabled ? undefined : onSnapshot(
    source,
    (snapshot) => setResult({
      source,
      feed: { state: 'ready', records: snapshot.docs.map((item) => ({ ...item.data(), id: item.id }) as T) },
    }),
    (error) => setResult({ source, feed: { state: 'error', retry, message:
      error.code === 'permission-denied' ? 'Access was denied. Check your account permissions.' :
      error.code === 'unavailable' ? 'The service is offline. Check your connection.' : 'The service could not complete this request.'
    } }),
  ), [source, attempt, enabled]);

  if (!enabled) return {state:'ready', records:[]}
  return result?.source === source ? result.feed : { state: 'loading' };
}

function useMarketplaceWrite() {
  const pending = useRef(false);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ message: string; error: boolean }>();

  async function run(action: () => Promise<unknown>, success: string, failure: string) {
    if (pending.current) return false;
    pending.current = true;
    setBusy(true);
    setFeedback(undefined);
    try {
      await action();
      setFeedback({ message: success, error: false });
      return true;
    } catch (err) {
      setFeedback({ message: failure, error: true });
      notify.error(getErrorMessage(err));
      return false;
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  const notice = feedback && (
    <p role={feedback.error ? 'alert' : 'status'} className={`flex items-start gap-2 rounded-xl p-4 text-sm ${feedback.error ? 'bg-danger-soft text-danger' : 'bg-success-soft text-success'}`}>
      {feedback.error ? <AlertTriangle size={20} aria-hidden /> : <CheckCircle2 size={20} aria-hidden />}
      {feedback.message}
    </p>
  );
  return { busy, notice, run, clearNotice: () => setFeedback(undefined), showError: (message: string) => setFeedback({ message, error: true }) };
}

function CategoryOptions() {
  return Object.entries(SERVICE_CATEGORIES).map(([id, label]) => <option key={id} value={id}>{label}</option>);
}

function FeedContents<T>({
  feed, label, empty, children,
}: {
  feed: Feed<T>;
  label: string;
  empty: string;
  children: (records: T[]) => ReactNode;
}) {
  if (feed.state === 'loading') return (
    <ListSkeleton rows={3} label={`Loading ${label}…`} />
  );
  if (feed.state === 'error') return (
    <ErrorState title={`Could not load ${label}`} description={feed.message} onRetry={feed.retry} />
  );
  return feed.records.length ? children(feed.records) : <EmptyState icon={<Inbox size={36} aria-hidden />} title={empty} />;
}

function QuoteRequestList({
  feed, empty, action, providerView = false,
}: {
  feed: Feed<ServiceQuoteRequest>;
  empty: string;
  providerView?: boolean;
  action?: (request: ServiceQuoteRequest) => ReactNode;
}) {
  return (
    <FeedContents feed={feed} label="quote requests" empty={empty}>
      {(requests) => (
        <RecordList preset={providerView ? {label:'Needs a quote',status:'Requested'} : {label:'Quotes received',status:'Quoted'}} label="quote requests" rows={[...requests].sort((a,b)=>(b.createdAt?.toMillis()??0)-(a.createdAt?.toMillis()??0))}
          name={r=>[r.serviceTitle,r.providerName,r.companyName,r.exhibitionName].join(' ')} status={r=>r.status}>
          {visible=><ul className="grid gap-4">
          {visible.map((request) => (
            <MovingRow as="li" key={request.id}>
              <li className="min-w-0 space-y-4 rounded-xl border border-border p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h4 className="text-lg font-semibold text-foreground">{request.serviceTitle}</h4>
                    <p className={mutedClass}>{request.providerName} · {request.companyName} · {request.exhibitionName}</p>
                  </div>
                  <SemanticStatus
                    tone={request.status === 'Quoted' ? 'success' : request.status === 'Requested' ? 'warning' : 'neutral'}
                    label={request.status === 'Requested' ? 'Awaiting provider quote' : request.status === 'Quoted' ? (providerView ? 'Quote sent' : 'Quote received') : 'Withdrawn'}
                  />
                </div>
                <p className="whitespace-pre-wrap break-words text-sm text-muted-foreground">{request.details}</p>
                {request.quote && (
                  <div className="kapt-panel p-4 text-sm">
                    <p className={mutedClass}>Quoted amount</p>
                    <p className="text-2xl font-semibold tabular-nums tracking-tight">{formatMoneyCode(request.quote.amount, request.quote.currency)}</p>
                    <p className="mt-4 border-t border-border pt-4 whitespace-pre-wrap break-words text-muted-foreground">{request.quote.terms}</p>
                  </div>
                )}
                {request.status === 'Requested' && action?.(request)}
              </li>
            </MovingRow>
          ))}
        </ul>}
        </RecordList>
      )}
    </FeedContents>
  );
}

function RequestEditor({ listing, initial, onDraft, onSend, busy, onCancel }: {
  listing: ServiceListing
  initial: string
  onDraft: (value: string) => void
  onSend: (details: string) => Promise<void>
  busy: boolean
  onCancel: () => void
}) {
  const id = useId()
  const {options} = serviceProfile(listing)
  const [draft,setDraft] = useState(()=>{
    if (initial.startsWith('{')) {
      try {
        const saved = JSON.parse(initial)
        if (Array.isArray(saved.selected) && typeof saved.notes==='string') {
          return {selected:options.filter(option=>saved.selected.includes(option)),notes:String(saved.notes)}
        }
      } catch { /* Legacy text draft */ }
    }
    return {selected:[] as string[], notes:initial}
  })
  const {selected,notes} = draft
  const [error,setError] = useState('')
  const [sending,setSending] = useState(false)
  const pending = busy || sending
  function save(next:string[], note:string) {
    setDraft({selected:next,notes:note})
    setError('')
    onDraft(next.length || note ? JSON.stringify({selected:next,notes:note}) : '')
  }
  return (
    <form data-reveal="" className="space-y-4 rounded-xl bg-background p-4" onSubmit={async event=>{
      event.preventDefault()
      if (pending) return
      if (!selected.length) return setError('Select at least one service.')
      const details = 'Requested services: '+selected.join(', ')+(notes.trim() ? '\n'+notes.trim() : '')
      if (details.length>2000) return setError('Shorten your notes to keep the request under 2,000 characters.')
      setSending(true)
      try { await onSend(details) } finally { setSending(false) }
    }}>
      <fieldset disabled={pending} aria-describedby={id}>
        <legend className="text-sm font-semibold">What do you need?</legend>
        <p id={id} className="text-sm text-muted-foreground">Select one or more services.</p>
        <div className="mt-2 grid gap-2 sm:grid-cols-2">
          {options.map(option=><label key={option} className="flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border border-border bg-card px-3 text-sm has-[:checked]:border-primary">
            <Checkbox checked={selected.includes(option)} onCheckedChange={checked=>
              save(checked ? [...selected,option] : selected.filter(s=>s!==option),notes)}/>
            {option}
          </label>)}
        </div>
      </fieldset>
      <label className="block text-sm">Additional details (optional)
        <Input className="mt-2" placeholder="Dates, quantities or special requirements" disabled={pending}
          value={notes} maxLength={2000} onChange={event=>save(selected,event.target.value)}/>
      </label>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <div className="flex flex-wrap justify-end gap-2">
        <Button size="sm" variant="secondary" type="button" disabled={pending} onClick={onCancel}>Cancel</Button>
        <Button size="sm" type="submit" loading={pending}>{pending ? 'Sending…' : 'Send quote request'}</Button>
      </div>
    </form>
  )
}

const examples: ServiceListing[] = [
  ['staffing','Exhibition hostesses','Welcome guests, scan badges and help visitors find the right team member. Include shift times, languages and headcount.'],
  ['accommodation','Hotel stays for exhibition teams','Request a room block close to the venue. Include your arrival and departure dates, room count and breakfast preferences.'],
  ['transport','Airport & venue transfers','Arrange transport from the airport to your hotel or exhibition. Include pickup points, luggage and passenger numbers.'],
  ['experiences','Guided safari & sundowner','Plan a guided wildlife excursion after the exhibition. Include your preferred date, group size and pickup point.'],
  ['hospitality','Stand catering & canapés','Plan a selection of small bites for your stand. Share your guest count, service times and dietary requirements.'],
  ['exhibition_services','Event photography','Capture your exhibition stand, product launches and team portraits. Specify coverage hours and your preferred delivery date.'],
  ['logistics','Exhibition freight & storage','Coordinate collection, delivery to your stand and secure storage of empty cases. Include shipment dimensions and venue access times.'],
  ['travel','Group flight planning','Compare flight options for your team. Include departure cities, arrival dates and preferred baggage allowances.'],
  ['experiences','Coffee farm tasting tour','Visit a coffee estate for a guided walk, roasting demonstration and tasting. Specify your group size and available afternoon.', 'coffee'],
  ['experiences','Nairobi food walk','Explore local markets and tasting stops with a guide. Include preferred times and any dietary needs.', 'food'],
  ['experiences','Studio & gallery visits','Meet local artists and visit independent galleries. Tell the host which media interest your group.', 'gallery'],
  ['experiences','Guided forest cycling','Explore forest trails by bicycle. Include group size, riding experience and preferred start time.', 'cycling'],
  ['accommodation','Serviced apartments','Find apartments for longer team stays. Include preferred neighbourhoods, dates and bedroom count.', 'apartments'],
  ['staffing','Multilingual interpreters','Arrange language support for trade meetings and stand demonstrations. Include the languages, sector and meeting schedule.', 'interpreters'],
  ['car_rentals','Self-drive car hire','Find a vehicle for your team. Share the rental dates, seat count and preferred collection location.'],
  ['exhibition_services','Stand graphics & printing','Request production and delivery of banners, backdrops and product brochures. Include sizes, quantities and artwork deadlines.', 'printing'],
].map(([category,title,description,slug])=>({
  id:'sample-'+(slug || category),category:category as ServiceCategory,title,description,active:true,
  providerUid:'',providerName:'Demo listing',location:'Nairobi',
}))

export function ExhibitorServiceDirectory({ workspace, userId, canRequest, rentals, verified=true, demo=false }: {
  workspace: ExhibitorWorkspace;
  userId: string;
  canRequest: boolean;
  rentals?: Rentals;
  verified?: boolean;
  demo?: boolean;
}) {
  const listingsQuery = useMemo(() => serviceListingsQuery(false), []);
  const requestsQuery = useMemo(() => exhibitorServiceRequestsQuery(userId, workspace.id), [userId, workspace.id]);
  const listings = useFeed<ServiceListing>(listingsQuery,verified);
  const requests = useFeed<ServiceQuoteRequest>(requestsQuery,verified);
  const published = listings.state==='ready' ? listings.records : []
  const samples = demo && verified ? examples.filter(sample=>!published.some(item=>item.category===sample.category)) : []
  const [previews,setPreviews] = useState<ServiceQuoteRequest[]>([])
  const [selected, setSelected] = useState<string>();
  const { busy, notice, run, showError, clearNotice } = useMarketplaceWrite();
  const confirm = useConfirm();

  const draft = useDraft('request.'+userId+'.'+workspace.id,{} as Record<string,string>)
  async function sendRequest(details: string, listing: ServiceListing) {
    if (samples.includes(listing)) {
      setPreviews(prev=>[{
        id:crypto.randomUUID(), listingId:listing.id, serviceTitle:listing.title, providerName:'Demo · local preview',
        providerUid:'', requesterUid:userId, workspaceId:workspace.id, exhibitionName:workspace.exhibitionName,
        companyName:workspace.companyName, details, status:'Requested',
      },...prev])
      draft.clear(listing.id)
      setSelected(undefined)
      notify.success('Demo request saved for this visit. No provider was contacted.')
      window.location.hash = 'exhibitor/exclusives/activity'
      return
    }
    if (!canRequest || !verified || listing.providerUid===userId) return;
    if (details.length < 10) {
      showError('Add at least 10 characters describing what you need.');
      return;
    }
    if (await run(
      () => createServiceQuoteRequest(listing, workspace, userId, details),
      'Quote request sent to ' + listing.providerName + '. Track the response in My quote requests.',
      'Could not send the request. Check the listing and workspace status, then try again.',
    )) {
      draft.clear(listing.id)
      setSelected(undefined);
      window.location.hash = "exhibitor/exclusives/activity";
    }
  }

  return <ExclusivesStore services={[...samples,...published]} rentals={rentals} busy={busy} notice={notice}
    onLeave={()=>{setSelected(undefined);clearNotice()}}
    serviceStatus={!verified ? <p>Verify your email to browse services and experiences.</p>
      : listings.state==='loading' ? <CardGridSkeleton count={3} label="Loading services…" />
      : listings.state==='error' ? <ErrorState title="Could not load services" description={listings.message} onRetry={listings.retry}/> : null}
    editor={(listing,action)=>{
      if (listing.providerUid===userId) return <p>This is your listing.</p>
      if (!canRequest && !samples.includes(listing)) return <p>Quote requests require an active exhibition workspace.</p>
      return <>
        <p className={mutedClass}>{samples.includes(listing)
          ? 'Demo only. This request stays in this preview and will not reach a provider.'
          : 'Request a provider quote. No booking or payment is made.'}</p>
        {selected===listing.id ? <>
          {draft.notice(listing.id,()=>setSelected(undefined))}
          <RequestEditor listing={listing} key={listing.id} busy={busy} initial={draft.field(listing.id)[0] ?? ''}
            onDraft={draft.field(listing.id)[1]}
            onSend={details=>sendRequest(details,listing)} onCancel={()=>setSelected(undefined)} />
        </> : <Button disabled={busy} onClick={()=>setSelected(listing.id)}>{action}</Button>}
      </>
    }}
    history={<>
      {previews.length>0 && <SurfaceCard><CardHeader title="Demo requests · local preview"/>
        {previews.map(preview=><div key={preview.id} className="space-y-2 py-2 break-words">
          <strong>{preview.serviceTitle}</strong><p>{preview.details}</p>
          <Button variant="secondary" onClick={()=>setPreviews(prev=>prev.filter(item=>item.id!==preview.id))}>Remove preview</Button>
        </div>)}
      </SurfaceCard>}
      <SurfaceCard>
        <CardHeader title="My quote requests" />
        <QuoteRequestList feed={requests} empty="No requests for this exhibition yet. Choose a published service to request a quote." action={canRequest ? (request) => (
          <Button size="sm" variant="secondary" disabled={busy} onClick={async () => {
            const result = await confirm({
              title: 'Withdraw quote request',
              description:
                'The provider will see this request as withdrawn and can no longer quote. You can send a new request later.',
              confirmLabel: 'Withdraw request',
              tone: 'danger',
            });
            if (!result.confirmed) return;
            void run(
              () => withdrawServiceQuoteRequest(request.id),
              'Quote request withdrawn.',
              'Could not withdraw the request. Its status may have changed.',
            );
          }}>Withdraw request</Button>
        ) : undefined} />
      </SurfaceCard>
    </>}
  />
}

export function ProviderServiceQuotes({ userId }: { userId: string }) {
  const source = useMemo(() => providerServiceRequestsQuery(userId), [userId]);
  const requests = useFeed<ServiceQuoteRequest>(source);
  const [selected, setSelected] = useState<string>();
  const { busy, notice, run, showError } = useMarketplaceWrite();

  const draft = useDraft('response.'+userId,{} as Record<string,{amount:string;currency:string;terms:string}>)
  function editDraft(id: string, field: 'amount' | 'currency' | 'terms', value: string) {
    const [current,update] = draft.field(id)
    update({...current ?? {amount:'', currency:'',terms:''},[field]:value})
  }
  async function sendQuote(event: FormEvent<HTMLFormElement>, request: ServiceQuoteRequest) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const amount = Number(data.get('amount'));
    const currency = String(data.get('currency')).trim().toUpperCase();
    const terms = String(data.get('terms')).trim();
    if (terms.length < 10 || !/^[A-Z]{3}$/.test(currency) || !Number.isFinite(amount) || amount <= 0) {
      showError('Enter a positive amount, a three-letter currency code, and at least 10 characters of terms.');
      return;
    }
    if (await run(
      () => submitServiceQuote(request.id, { amount, currency, terms }),
      'Quote sent to ' + request.companyName + '.',
      'Could not send the quote. The request may have been withdrawn.',
    )) { draft.clear(request.id); setSelected(undefined) }
  }

  return (
    <SurfaceCard className="space-y-4">
      {notice}
      <QuoteRequestList providerView feed={requests} empty="No service quote requests yet. Ensure your provider profile and listings are published." action={(request) => (
        selected === request.id ? (
          <form data-reveal="" className="max-w-xl space-y-4 rounded-xl bg-background p-4" onSubmit={(event) => void sendQuote(event, request)}>
            {draft.notice(request.id,()=>setSelected(undefined))}
            <div className="grid gap-2">
              <label className={labelClass}><span>Quote amount <span aria-hidden="true" className="text-danger">*</span></span>
                <AmountInput currency={draft.field(request.id)[0]?.currency || ''} value={draft.field(request.id)[0]?.amount ?? ''} onChange={event => editDraft(request.id, 'amount', event.target.value)} name="amount" type="number" className={fieldClass} required min="0.01" max="1000000000" step="0.01" />
              </label>
              <label className={labelClass}><span>Currency <span aria-hidden="true" className="text-danger">*</span></span>
                <Input value={draft.field(request.id)[0]?.currency ?? ''} onChange={event => editDraft(request.id, 'currency', event.target.value)} name="currency" className={fieldClass} required pattern="[A-Za-z]{3}" maxLength={3} placeholder="KES" />
              </label>
            </div>
            <label className={labelClass}><span>Scope and terms <span aria-hidden="true" className="text-danger">*</span></span>
              <Textarea value={draft.field(request.id)[0]?.terms ?? ''} onChange={event => editDraft(request.id, 'terms', event.target.value)} name="terms" className={fieldClass} required minLength={10} maxLength={2000} rows={4} />
            </label>
            <div className="flex flex-wrap justify-end gap-2">
              <Button size="sm" variant="secondary" disabled={busy} onClick={() => setSelected(undefined)}>Cancel</Button>
              <Button type="submit" size="sm" loading={busy}>{busy ? 'Sending…' : 'Send quote'}</Button>
            </div>
          </form>
        ) : <Button size="sm" disabled={busy} data-magnetic="" onClick={() => setSelected(request.id)}>Respond with quote</Button>
      )} />
    </SurfaceCard>
  );
}

export function AdminServiceMarketplace() {
  const listings = useFeed<ServiceListing>(useMemo(() => serviceListingsQuery(true), []));
  const requests = useFeed<ServiceQuoteRequest>(useMemo(adminServiceRequestsQuery, []));
  const providerFeed = useFeed<UserProfile>(useMemo(serviceProvidersQuery, []));
  const [editing, setEditing] = useState<ServiceListing>();
  const [showForm, setShowForm] = useState(false);
  const providers = providerFeed.state === 'ready' ? providerFeed.records : [];
  const { busy, notice, run, showError } = useMarketplaceWrite();

  const [providerUid, setProviderUid] = useState('');
  async function saveListing(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    if (!editing && !providers.some(provider => provider.uid === providerUid)) {
      showError('Select a verified partner.');
      return;
    }
    const title = String(data.get('title')).trim();
    const providerName = String(data.get('providerName')).trim();
    const location = String(data.get('location')).trim();
    const description = String(data.get('description')).trim();
    if (title.length < 2 || providerName.length < 2 || location.length < 2 || description.length < 10) {
      showError('Enter a service title, provider, location, and a description of at least 10 characters.');
      return;
    }
    if (await run(
      () => saveServiceListing({
        title, providerName, location, description,
        providerUid: editing?.providerUid ?? String(data.get('providerUid')),
        category: data.get('category') as ServiceCategory,
        active: data.has('active'),
      }, editing?.id),
      'Service listing saved.',
      'Could not save the listing. Published listings require a verified provider.',
    )) {
      form.reset();
      setProviderUid('');
      setEditing(undefined);
      setShowForm(false);
    }
  }

  const formOpen = showForm || Boolean(editing);

  return (
    <div className="space-y-4">
      {formOpen && (
        <SurfaceCard>
          <CardHeader
            title={editing ? 'Edit service listing' : 'Add service listing'}
            action={
              <Button
                size="sm"
                variant="secondary"
                disabled={busy}
                onClick={() => {
                  setEditing(undefined);
                  setShowForm(false);
                }}
              >
                Cancel
              </Button>
            }
          />
          {notice}
          <form key={editing?.id ?? 'new'} onSubmit={(event) => void saveListing(event)} className="space-y-2">
            <div className="grid gap-4 sm:grid-cols-2">
              <label className={labelClass}><span>Service title <span aria-hidden="true" className="text-danger">*</span></span>
                <Input name="title" className={fieldClass} required minLength={2} maxLength={120} defaultValue={editing?.title} />
              </label>
              <label className={labelClass}><span>Provider name <span aria-hidden="true" className="text-danger">*</span></span>
                <Input name="providerName" className={fieldClass} required minLength={2} maxLength={120} defaultValue={editing?.providerName} />
              </label>
            </div>
            {!editing && (
              <div className={labelClass}>
                <span>Provider account <span aria-hidden="true" className="text-danger">*</span></span>
                <input type="hidden" name="providerUid" value={providerUid} />
                <ChoicePicker label="Select a verified partner" value={providerUid} onChange={setProviderUid}
                  options={providers.map(provider => ({ value: provider.uid, label: [provider.organisationName, provider.displayName].filter(Boolean).join(' · ') }))} />
              </div>
            )}
            {!editing && providerFeed.state === 'loading' && (
              <div role="status" aria-label="Loading provider accounts…">
                <span className="sr-only">Loading provider accounts…</span>
                <Skeleton className="h-11 w-full" />
              </div>
            )}
            {!editing && providerFeed.state === 'error' && <p role="alert" className="text-sm text-danger">Could not load provider accounts.</p>}
            {!editing && providerFeed.state === 'ready' && !providers.length && (
              <p className={mutedClass}>A verified provider is required. Verify a partner in Accounts before adding a listing.</p>
            )}
            <div className="grid gap-4 sm:grid-cols-2">
              <label className={labelClass}>Category
                <select name="category" className={fieldClass} defaultValue={editing?.category}><CategoryOptions /></select>
              </label>
              <label className={labelClass}><span>Service location <span aria-hidden="true" className="text-danger">*</span></span>
                <Input name="location" className={fieldClass} required minLength={2} maxLength={160} defaultValue={editing?.location} />
              </label>
            </div>
            <label className={labelClass}><span>Description <span aria-hidden="true" className="text-danger">*</span></span>
              <Textarea name="description" className={fieldClass} required minLength={10} maxLength={1000} rows={3} defaultValue={editing?.description} />
            </label>
            <label className="flex items-center gap-2 text-sm">
              <Checkbox className="size-5" name="active" value="on" defaultChecked={editing?.active ?? true} /> Published in the directory
            </label>
            <div className="flex flex-wrap gap-2">
              <Button type="submit" size="sm" loading={busy} disabled={!editing && !providers.length}>Save listing</Button>
            </div>
          </form>
        </SurfaceCard>
      )}

      <SurfaceCard>
        <CardHeader
          title="Service listings"
          action={
            !formOpen ? (
              <Button
                size="sm"
                variant="primary"
                onClick={() => {
                  setEditing(undefined);
                  setProviderUid('');
                  setShowForm(true);
                }}
              >
                Add listing
              </Button>
            ) : undefined
          }
        />
        {!formOpen && notice}
        <FeedContents feed={listings} label="listings" empty="No services have been added yet.">
          {(records) => (
            <ul className="divide-y divide-border">
              {[...records].sort((a, b) => a.title.localeCompare(b.title)).map((listing) => (
                <MovingRow as="li" key={listing.id}>
                  <li className="flex flex-wrap items-center justify-between gap-2 py-4">
                    <div>
                      <p className="font-semibold">{listing.title}</p>
                      <p className={mutedClass}>{listing.providerName} · {listing.location}</p>
                      <SemanticStatus tone={listing.active ? 'success' : 'neutral'} label={listing.active ? 'Published' : 'Hidden'} />
                    </div>
                    <Button size="sm" variant="secondary" disabled={busy} onClick={() => { setProviderUid(''); setEditing(listing); setShowForm(true); }}>Edit listing</Button>
                  </li>
                </MovingRow>
              ))}
            </ul>
          )}
        </FeedContents>
      </SurfaceCard>

      <SurfaceCard>
        <CardHeader title="Marketplace quote requests" />
        <QuoteRequestList feed={requests} empty="No marketplace quote requests yet." />
      </SurfaceCard>
    </div>
  );
}
