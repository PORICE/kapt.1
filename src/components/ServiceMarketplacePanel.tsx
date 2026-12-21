import { Switch } from '@/components/ui/switch'
import { useGlass } from '@/design-system/Glass'
import { Checkbox as GlassCheckbox } from '../../vendor/liquid-glass/controls/Checkbox'
import { useAuth } from '../firebase/authContext';
import { FormField, ValidatedForm } from './ValidatedForm';
import { useSearchSource } from './WorkspaceSearch';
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
import { notify, useConfirm, useToast } from '../design-system/components/Feedback';
import { getErrorMessage } from '../utils/errors';
import { formatMoneyCode } from '../utils/format';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import { onSnapshot } from 'firebase/firestore';
import type { Query } from 'firebase/firestore';
import { Inbox, AlertTriangle } from 'lucide-react';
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
  const toast = useToast();
  const pending = useRef(false);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<string>();

  async function run(action: () => Promise<unknown>, success: string, failure: string) {
    if (pending.current) return false;
    pending.current = true;
    setBusy(true);
    setFeedback(undefined);
    try {
      await action();
      toast.success(success, { duration: 3000 });
      return true;
    } catch (err) {
      setFeedback(failure);
      notify.error(getErrorMessage(err));
      return false;
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  const notice = feedback && (
    <p role="alert" className="flex items-start gap-2 rounded-xl bg-danger-soft p-4 text-sm text-danger">
      <AlertTriangle size={20} aria-hidden />
      {feedback}
    </p>
  );
  return { busy, notice, run, clearNotice: () => setFeedback(undefined), showError: setFeedback };
}

function CategoryOptions() {
  return Object.entries(SERVICE_CATEGORIES).map(([id, label]) => <option key={id} value={id}>{label}</option>);
}

function FeedContents<T>({
  feed, label, empty, emptyDescription, emptyAction, loading, children,
}: {
  feed: Feed<T>;
  label: string;
  empty: string;
  emptyDescription?: string;
  emptyAction?: ReactNode;
  loading?: ReactNode;
  children: (records: T[]) => ReactNode;
}) {
  if (feed.state === 'loading') return loading ?? (
    <ListSkeleton rows={3} label={`Loading ${label}…`} />
  );
  if (feed.state === 'error') return (
    <ErrorState title={`Could not load ${label}`} description={feed.message} onRetry={feed.retry} />
  );
  return feed.records.length ? children(feed.records) : <EmptyState icon={<Inbox size={36} aria-hidden />} title={empty} description={emptyDescription} action={emptyAction} />;
}

const exhibitorQuoteRoute = '#exhibitor/exclusives/activity';
const providerQuoteRoute = '#partner/service_quotes';
const adminQuoteRoute = '#admin/marketplace';

function scopeQuoteRequests(
  feed: Feed<ServiceQuoteRequest>,
  includes: (request: ServiceQuoteRequest) => boolean,
): Feed<ServiceQuoteRequest> {
  return feed.state === 'ready' ? { ...feed, records: feed.records.filter(includes) } : feed;
}

function useQuoteSearch(feed: Feed<ServiceQuoteRequest>, route: string) {
  useSearchSource(() => {
    if (feed.state !== 'ready') return [];
    return feed.records.map(request => ({
      label: ['Quotes', request.serviceTitle, request.exhibitionName, request.companyName, request.id].filter(Boolean).join(' · '),
      run: () => { window.location.hash = route + '/' + encodeURIComponent(request.id); },
    }));
  });
}

function QuoteRequestsSkeleton() {
  return (
    <div role="status" aria-label="Loading quote requests…" className="space-y-4">
      <span className="sr-only">Loading quote requests…</span>
      <div aria-hidden="true" className="flex flex-wrap gap-2">
        <Skeleton className="h-11 w-32" />
        <Skeleton className="h-11 min-w-40 flex-1" />
        <Skeleton className="h-11 w-28" />
        <Skeleton className="h-11 w-28" />
      </div>
      {[0, 1, 2].map(row => (
        <div key={row} aria-hidden="true" className="space-y-4 rounded-xl border border-border p-4">
          <div className="flex flex-wrap justify-between gap-2">
            <div className="min-w-0 space-y-2">
              <Skeleton className="h-5 w-40 max-w-full" />
              <Skeleton className="h-4 w-48 max-w-full" />
            </div>
            <Skeleton className="h-6 w-24 rounded-full" />
          </div>
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-11 w-36" />
        </div>
      ))}
    </div>
  );
}

function QuoteRequestList({
  feed, route, empty, emptyDescription, emptyAction, action, providerView = false,
}: {
  feed: Feed<ServiceQuoteRequest>;
  route: string;
  empty: string;
  emptyDescription?: string;
  emptyAction?: ReactNode;
  providerView?: boolean;
  action?: (request: ServiceQuoteRequest) => ReactNode;
}) {
  const [hash, setHash] = useState(() => window.location.hash);
  const heading = useRef<HTMLHeadingElement>(null);
  const labelStatus = ({ status }: ServiceQuoteRequest) =>
    status === 'Requested' ? 'Awaiting provider quote' : status === 'Quoted' ? (providerView ? 'Quote sent' : 'Quote received') : 'Withdrawn';
  useEffect(() => {
    const synchronize = () => setHash(window.location.hash);
    window.addEventListener('hashchange', synchronize);
    return () => window.removeEventListener('hashchange', synchronize);
  }, []);
  const selected = feed.state === 'ready'
    ? feed.records.find(request => hash === route + '/' + encodeURIComponent(request.id))
    : undefined;
  const unavailable = feed.state === 'ready' && hash.startsWith(route + '/') && !selected;
  useEffect(() => { if (selected) heading.current?.focus(); }, [selected?.id]);

  return (
    <>
    {(selected || unavailable) && (
      <div className="mb-4 flex flex-wrap items-center gap-4">
        <Button variant="secondary" size="sm" onClick={() => { window.location.hash = route; }}>
          All quote requests
        </Button>
        {unavailable && <p role="status" className={mutedClass}>This quote request is unavailable in this workspace.</p>}
      </div>
    )}
    <FeedContents feed={feed} label="quote requests" empty={empty} emptyDescription={emptyDescription}
      emptyAction={emptyAction} loading={<QuoteRequestsSkeleton />}>
      {(requests) => (
        <RecordList key={selected?.id ?? "all"} preset={providerView ? {label:'Needs a quote',status:'Requested'} : {label:'Quotes received',status:'Quoted'}} label="quote requests" rows={(selected ? [selected] : [...requests]).sort((a,b)=>(b.createdAt?.toMillis()??0)-(a.createdAt?.toMillis()??0))}
          name={r=>[r.serviceTitle,r.providerName,r.companyName,r.exhibitionName].join(' ')} status={r=>r.status} statusLabel={labelStatus}>
          {visible=><ul className="grid gap-4">
          {visible.map((request) => (
            <MovingRow as="li" key={request.id}>
              <li className="min-w-0 space-y-4 rounded-xl border border-border p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h4
                      ref={selected?.id === request.id ? heading : undefined}
                      id={selected?.id === request.id ? 'selected-quote' : undefined}
                      tabIndex={selected?.id === request.id ? -1 : undefined}
                      className="text-lg font-semibold text-foreground"
                    >{request.serviceTitle}</h4>
                    <p className={mutedClass}>{request.providerName} · {request.companyName} · {request.exhibitionName}</p>
                  </div>
                  <SemanticStatus
                    tone={request.status === 'Quoted' ? 'success' : request.status === 'Requested' ? 'warning' : 'neutral'}
                    label={labelStatus(request)}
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
    </>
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
  const glass = useGlass()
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
          {options.map(option=>glass ? <GlassCheckbox key={option} label={option} checked={selected.includes(option)}
            disabled={pending} onChange={checked=>save(checked ? [...selected,option] : selected.filter(s=>s!==option),notes)} />
            : <label key={option} className="flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border border-border bg-card px-3 text-sm has-[:checked]:border-primary">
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
  const requests = scopeQuoteRequests(useFeed<ServiceQuoteRequest>(requestsQuery, verified),
    request => request.requesterUid === userId && request.workspaceId === workspace.id);
  useQuoteSearch(requests, exhibitorQuoteRoute);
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
        </> : <Button disabled={busy} data-create="" aria-expanded={false} onClick={()=>setSelected(listing.id)}>{action}</Button>}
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
        <QuoteRequestList feed={requests} route={exhibitorQuoteRoute} empty="No quote requests for this exhibition yet"
          emptyDescription="Requests appear here after you contact a provider from a service listing."
          emptyAction={<Button variant="secondary" size="sm" onClick={() => {
            window.location.hash = 'exhibitor/exclusives';
          }}>Browse services</Button>}
          action={canRequest ? (request) => (
          <Button size="sm" variant="secondary" disabled={busy} onClick={async () => {
            const result = await confirm({
              title: 'Withdraw quote request',
              description:
                `Withdraw the request for “${request.serviceTitle}” from ${request.providerName}? The provider can no longer quote on this request.`,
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
  const requests = scopeQuoteRequests(useFeed<ServiceQuoteRequest>(source),
    request => request.providerUid === userId);
  useQuoteSearch(requests, providerQuoteRoute);
  const [selected, setSelected] = useState<string>();
  const { busy, notice, run, showError, clearNotice } = useMarketplaceWrite();

  function openResponse(id: string) {
    clearNotice();
    setSelected(id);
    requestAnimationFrame(() => document.getElementById('service-quote-amount')?.focus());
  }

  function closeResponse(id: string) {
    clearNotice();
    setSelected(undefined);
    requestAnimationFrame(() => document.getElementById('provider-quote-response-' + id)?.focus());
  }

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
      <QuoteRequestList providerView feed={requests} route={providerQuoteRoute} empty="No service quote requests yet"
        emptyDescription="New enquiries appear here when exhibitors request a quote from one of your published listings."
        action={(request) => (
        selected === request.id ? (
          <ValidatedForm key={request.id} data-reveal="" className="max-w-xl space-y-4 rounded-xl bg-background p-4" onSubmit={(event) => void sendQuote(event, request)}>
            {!busy && draft.notice(request.id, () => closeResponse(request.id))}
            <FormField label="Quote amount" hint="Enter 0.01 to 1,000,000,000 with up to two decimal places.">
              <AmountInput id="service-quote-amount" disabled={busy} currency={/^[A-Za-z]{3}$/.test(draft.field(request.id)[0]?.currency ?? '') ? draft.field(request.id)[0].currency : ''} value={draft.field(request.id)[0]?.amount ?? ''} onChange={event => editDraft(request.id, 'amount', event.target.value)} name="amount" type="number" className={fieldClass} required min="0.01" max="1000000000" step="0.01" />
            </FormField>
            <FormField label="Currency" hint="Use a three-letter currency code, such as KES.">
              <Input id="service-quote-currency" disabled={busy} title="Use a three-letter currency code, such as KES." value={draft.field(request.id)[0]?.currency ?? ''} onChange={event => editDraft(request.id, 'currency', event.target.value)} name="currency" className={fieldClass} required pattern="[A-Za-z]{3}" maxLength={3} placeholder="KES" />
            </FormField>
            <FormField label="Scope and terms" hint="Describe what is included and any payment or delivery terms in 10 to 2,000 characters.">
              <Textarea id="service-quote-terms" disabled={busy} value={draft.field(request.id)[0]?.terms ?? ''} onChange={event => editDraft(request.id, 'terms', event.target.value)} name="terms" className={fieldClass} required minLength={10} maxLength={2000} rows={4} />
            </FormField>
            <div className="flex flex-wrap justify-end gap-2">
              <Button size="sm" variant="secondary" disabled={busy} onClick={() => closeResponse(request.id)}>Cancel</Button>
              <Button type="submit" size="sm" loading={busy}>Send quote</Button>
            </div>
          </ValidatedForm>
        ) : <Button id={'provider-quote-response-' + request.id} size="sm" disabled={busy} data-magnetic=""
          data-create="" aria-expanded={false} onClick={() => openResponse(request.id)}>Respond with quote</Button>
      )} />
    </SurfaceCard>
  );
}

export function AdminServiceMarketplace() {
  const { user, isSuperAdmin } = useAuth();
  const listings = useFeed<ServiceListing>(useMemo(() => serviceListingsQuery(true), []));
  const requests = useFeed<ServiceQuoteRequest>(useMemo(adminServiceRequestsQuery, []));
  useQuoteSearch(requests, adminQuoteRoute);
  const providerFeed = useFeed<UserProfile>(useMemo(serviceProvidersQuery, []));
  const [editing, setEditing] = useState<ServiceListing>();
  const [showForm, setShowForm] = useState(false);
  const providers = providerFeed.state === 'ready'
    ? providerFeed.records.filter(provider => provider.role === 'partner' && provider.verificationStatus === 'verified')
    : [];
  const { busy, notice, run, showError } = useMarketplaceWrite();

  const [providerUid, setProviderUid] = useState('');
  async function saveListing(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!user || !isSuperAdmin) return;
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
      }, { actorUid: user.uid, actorName: user.displayName || 'Super Admin' }, editing),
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
  function closeEditor() {
    setEditing(undefined);
    setShowForm(false);
  }

  return (
    <div className="space-y-4">
      {formOpen && (
        <SurfaceCard>
          <CardHeader title={editing ? 'Edit service listing' : 'Add service listing'} />
          {notice}
          <ValidatedForm key={editing?.id ?? 'new'} data-reveal="" onSubmit={(event) => void saveListing(event)} className="max-w-xl space-y-4">
            <FormField label="Service title">
              <Input id="service-listing-title" data-create={editing ? undefined : ""} name="title" className={fieldClass} required minLength={2} maxLength={120} defaultValue={editing?.title} />
            </FormField>
            <FormField label="Provider name">
              <Input id="service-listing-provider" name="providerName" className={fieldClass} required minLength={2} maxLength={120} defaultValue={editing?.providerName} />
            </FormField>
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
            <FormField label="Category">
              <select id="service-listing-category" name="category" className={fieldClass} defaultValue={editing?.category}><CategoryOptions /></select>
            </FormField>
            <FormField label="Service location" hint="Enter the city or area where the provider operates.">
              <Input id="service-listing-location" name="location" className={fieldClass} required minLength={2} maxLength={160} defaultValue={editing?.location} />
            </FormField>
            <FormField label="Description" hint="Describe what customers can request. Use 10 to 1,000 characters.">
              <Textarea id="service-listing-description" name="description" className={fieldClass} required minLength={10} maxLength={1000} rows={3} defaultValue={editing?.description} />
            </FormField>
            <label className="flex items-center gap-2 text-sm">
              <Switch name="active" value="on" defaultChecked={editing?.active ?? true} /> Published in the directory
            </label>
            <div className="flex flex-wrap justify-end gap-2">
              <Button type="button" size="sm" variant="secondary" disabled={busy} onClick={closeEditor}>Cancel</Button>
              <Button type="submit" size="sm" loading={busy} disabled={!editing && !providers.length}>Save listing</Button>
            </div>
          </ValidatedForm>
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
                data-create={formOpen ? undefined : ''}
                aria-expanded={formOpen}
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
                    <Button size="sm" variant="secondary" disabled={busy}
                      data-create={formOpen && editing?.id === listing.id ? undefined : ''}
                      aria-expanded={formOpen && editing?.id === listing.id}
                      onClick={() => { setProviderUid(''); setEditing(listing); setShowForm(true); }}>Edit listing</Button>
                  </li>
                </MovingRow>
              ))}
            </ul>
          )}
        </FeedContents>
      </SurfaceCard>

      <SurfaceCard>
        <CardHeader title="Marketplace quote requests" />
        <QuoteRequestList feed={requests} route={adminQuoteRoute} empty="No marketplace quote requests yet" emptyDescription="Requests appear after exhibitors contact a marketplace provider." />
      </SurfaceCard>
    </div>
  );
}
