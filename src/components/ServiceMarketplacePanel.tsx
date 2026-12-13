import { notify, useConfirm } from '../design-system/components/Feedback';
import { getErrorMessage } from '../utils/errors';
import { formatMoneyCode } from '../utils/format';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import { onSnapshot } from 'firebase/firestore';
import type { Query } from 'firebase/firestore';
import { Inbox, Search, CheckCircle2, AlertTriangle } from 'lucide-react';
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

const fieldClass = 'min-h-11 w-full rounded-[10px] border border-[#E5E7EB] bg-white px-3 py-2 text-[14px] font-normal text-[#111315]';
const labelClass = 'grid min-w-0 gap-1.5 text-sm font-medium text-[#525866]';
const mutedClass = 'text-[13px] text-[#525866]';

type Feed<T> = { state: 'loading' } | { state: 'error'; message: string; retry: () => void } | { state: 'ready'; records: T[] };

function useFeed<T>(source: Query): Feed<T> {
  const [result, setResult] = useState<{ source: Query; feed: Feed<T> }>();

  const [attempt, setAttempt] = useState(0);
  function retry() {
    setResult(undefined);
    setAttempt(value => value + 1);
  }

  useEffect(() => onSnapshot(
    source,
    (snapshot) => setResult({
      source,
      feed: { state: 'ready', records: snapshot.docs.map((item) => ({ ...item.data(), id: item.id }) as T) },
    }),
    (error) => setResult({ source, feed: { state: 'error', retry, message:
      error.code === 'permission-denied' ? 'Access was denied. Check your account permissions.' :
      error.code === 'unavailable' ? 'The service is offline. Check your connection.' : 'The service could not complete this request.'
    } }),
  ), [source, attempt]);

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
    <p role={feedback.error ? 'alert' : 'status'} className={`flex items-start gap-2 rounded-xl p-3 text-sm ${feedback.error ? 'bg-[#FEE4E2] text-[#B42318]' : 'bg-[#DCFCE7] text-[#166534]'}`}>
      {feedback.error ? <AlertTriangle size={18} aria-hidden /> : <CheckCircle2 size={18} aria-hidden />}
      {feedback.message}
    </p>
  );
  return { busy, notice, run, showError: (message: string) => setFeedback({ message, error: true }) };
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
    <div role="status" className="space-y-3">
      <p className={mutedClass}>Loading {label}…</p>
      <Skeleton className="h-6 w-1/3" />
      <Skeleton className="h-20 w-full" />
    </div>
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
        <ul className="grid gap-4">
          {[...requests].sort((a, b) => (b.createdAt?.toMillis() ?? 0) - (a.createdAt?.toMillis() ?? 0)).map((request) => (
            <li key={request.id} className="min-w-0 space-y-4 rounded-[14px] border border-[#E5E7EB] p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h4 className="text-lg font-semibold text-[#111315]">{request.serviceTitle}</h4>
                  <p className={mutedClass}>{request.providerName} · {request.companyName} · {request.exhibitionName}</p>
                </div>
                <SemanticStatus
                  tone={request.status === 'Quoted' ? 'success' : request.status === 'Requested' ? 'warning' : 'neutral'}
                  label={request.status === 'Requested' ? 'Awaiting provider quote' : request.status === 'Quoted' ? (providerView ? 'Quote sent' : 'Quote received') : 'Withdrawn'}
                />
              </div>
              <p className="whitespace-pre-wrap break-words text-sm text-[#525866]">{request.details}</p>
              {request.quote && (
                <div className="rounded-xl bg-[#F6F7F9] p-3 text-sm">
                  <p className={mutedClass}>Quoted amount</p>
                  <p className="text-2xl font-semibold tabular-nums tracking-tight">{formatMoneyCode(request.quote.amount, request.quote.currency)}</p>
                  <p className="mt-3 border-t border-[#E5E7EB] pt-3 whitespace-pre-wrap break-words text-[#525866]">{request.quote.terms}</p>
                </div>
              )}
              {request.status === 'Requested' && action?.(request)}
            </li>
          ))}
        </ul>
      )}
    </FeedContents>
  );
}

export function ExhibitorServiceDirectory({ workspace, userId, canRequest }: {
  workspace: ExhibitorWorkspace;
  userId: string;
  canRequest: boolean;
}) {
  const listingsQuery = useMemo(() => serviceListingsQuery(false), []);
  const requestsQuery = useMemo(() => exhibitorServiceRequestsQuery(userId, workspace.id), [userId, workspace.id]);
  const listings = useFeed<ServiceListing>(listingsQuery);
  const requests = useFeed<ServiceQuoteRequest>(requestsQuery);
  const [category, setCategory] = useState('');
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<string>();
  const { busy, notice, run, showError } = useMarketplaceWrite();
  const confirm = useConfirm();

  const [drafts, setDrafts] = useState<Record<string, string>>({});
  async function sendRequest(event: FormEvent<HTMLFormElement>, listing: ServiceListing) {
    event.preventDefault();
    const details = String(new FormData(event.currentTarget).get('details')).trim();
    if (!canRequest) return;
    if (details.length < 10) {
      showError('Add at least 10 characters describing what you need.');
      return;
    }
    if (await run(
      () => createServiceQuoteRequest(listing, workspace, userId, details),
      'Quote request sent to ' + listing.providerName + '. Track the response in My quote requests.',
      'Could not send the request. Check the listing and workspace status, then try again.',
    )) {
      setDrafts(current => ({ ...current, [listing.id]: '' }));
      setSelected(undefined);
    }
  }

  return (
    <div className="space-y-5">
      <SurfaceCard>
        <CardHeader title="Service directory" />
        <div className="mb-5 grid gap-3 sm:grid-cols-[2fr_1fr]">
          <label className={labelClass}>
            Search services
            <input disabled={listings.state !== 'ready'} type="search" className={fieldClass} value={search} onChange={(event) => setSearch(event.target.value)} />
          </label>
          <label className={labelClass}>
            Category
            <select disabled={listings.state !== 'ready'} className={fieldClass} value={category} onChange={(event) => setCategory(event.target.value)}>
              <option value="">All categories</option>
              <CategoryOptions />
            </select>
          </label>
        </div>
        {!canRequest && <p className={`mb-4 ${mutedClass}`}>Quote requests require an active exhibition workspace.</p>}
        {notice}
        <FeedContents feed={listings} label="services" empty="No services have been published yet.">
          {(records) => {
            const searchTerm = search.trim().toLowerCase();
            const matches = records
              .filter((item) => (!category || item.category === category) &&
                [item.title, item.providerName, item.location, item.description, SERVICE_CATEGORIES[item.category]]
                  .some((value) => value?.toLowerCase().includes(searchTerm)))
              .sort((a, b) => a.title.localeCompare(b.title));
            if (!matches.length) return <EmptyState icon={<Search size={36} aria-hidden />} title="No matching services" description="Try a different search or category." />;
            return (
              <div className="mt-4 grid items-start gap-5 grid-cols-[repeat(auto-fit,minmax(min(100%,19rem),1fr))]">
                {matches.map((listing) => (
                  <article key={listing.id} className="min-w-0 space-y-4 rounded-2xl border border-[#E5E7EB] p-4">
                    <p className={mutedClass}>{SERVICE_CATEGORIES[listing.category]} · {listing.location}</p>
                    <div>
                      <h4 className="text-lg font-semibold text-[#111315]">{listing.title}</h4>
                      <p className={mutedClass}>{listing.providerName}</p>
                    </div>
                    <p className="whitespace-pre-wrap break-words text-sm text-[#525866]">{listing.description}</p>
                    {canRequest && listing.providerUid !== userId && (selected === listing.id ? (
                      <form className="space-y-4 rounded-[14px] bg-[#F6F7F9] p-4" onSubmit={(event) => void sendRequest(event, listing)}>
                        <label className={labelClass}>
                          <span>What do you need? <span aria-hidden="true" className="text-[#B42318]">*</span></span>
                          <span className={mutedClass}>Enter 10 to 2,000 characters.</span>
                          <textarea value={drafts[listing.id] ?? ''} onChange={event => setDrafts({ ...drafts, [listing.id]: event.target.value })} name="details" className={fieldClass} required minLength={10} maxLength={2000} rows={4}
                            placeholder="Include dates, quantities, and any service requirements." />
                        </label>
                        <div className="flex flex-wrap gap-2">
                          <Button size="sm" type="submit" disabled={busy}>{busy ? 'Sending…' : 'Send quote request'}</Button>
                          <Button size="sm" variant="secondary" disabled={busy} onClick={() => setSelected(undefined)}>Cancel</Button>
                        </div>
                      </form>
                    ) : (
                      <Button size="sm" variant="secondary" disabled={busy} onClick={() => setSelected(listing.id)}>Request a quote</Button>
                    ))}
                  </article>
                ))}
              </div>
            );
          }}
        </FeedContents>
      </SurfaceCard>
      <SurfaceCard>
        <CardHeader title="My quote requests" />
        <QuoteRequestList feed={requests} empty="You have no quote requests for this exhibition." action={canRequest ? (request) => (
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
    </div>
  );
}

export function ProviderServiceQuotes({ userId }: { userId: string }) {
  const source = useMemo(() => providerServiceRequestsQuery(userId), [userId]);
  const requests = useFeed<ServiceQuoteRequest>(source);
  const [selected, setSelected] = useState<string>();
  const { busy, notice, run, showError } = useMarketplaceWrite();

  const [drafts, setDrafts] = useState<Record<string, {amount: string; currency: string; terms: string}>>({});
  function editDraft(id: string, field: 'amount' | 'currency' | 'terms', value: string) {
    setDrafts(current => ({ ...current, [id]: { ...(current[id] ?? { amount: '', currency: '', terms: '' }), [field]: value } }));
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
    )) setSelected(undefined);
  }

  return (
    <SurfaceCard className="space-y-4">
      <CardHeader title="Received requests" />
      {notice}
      <QuoteRequestList providerView feed={requests} empty="No quote requests have been sent to your service listings." action={(request) => (
        selected === request.id ? (
          <form className="max-w-xl space-y-4 rounded-[14px] bg-[#F6F7F9] p-4" onSubmit={(event) => void sendQuote(event, request)}>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className={labelClass}><span>Quote amount <span aria-hidden="true" className="text-[#B42318]">*</span></span>
                <input value={drafts[request.id]?.amount ?? ''} onChange={event => editDraft(request.id, 'amount', event.target.value)} name="amount" type="number" className={fieldClass} required min="0.01" max="1000000000" step="0.01" />
              </label>
              <label className={labelClass}><span>Currency <span aria-hidden="true" className="text-[#B42318]">*</span></span>
                <input value={drafts[request.id]?.currency ?? ''} onChange={event => editDraft(request.id, 'currency', event.target.value)} name="currency" className={fieldClass} required pattern="[A-Za-z]{3}" maxLength={3} placeholder="KES" />
              </label>
            </div>
            <label className={labelClass}><span>Scope and terms <span aria-hidden="true" className="text-[#B42318]">*</span></span>
              <textarea value={drafts[request.id]?.terms ?? ''} onChange={event => editDraft(request.id, 'terms', event.target.value)} name="terms" className={fieldClass} required minLength={10} maxLength={2000} rows={4} />
            </label>
            <div className="flex flex-wrap gap-2">
              <Button type="submit" size="sm" disabled={busy}>{busy ? 'Sending…' : 'Send quote'}</Button>
              <Button size="sm" variant="secondary" disabled={busy} onClick={() => setSelected(undefined)}>Cancel</Button>
            </div>
          </form>
        ) : <Button size="sm" disabled={busy} onClick={() => setSelected(request.id)}>Respond with quote</Button>
      )} />
    </SurfaceCard>
  );
}

export function AdminServiceMarketplace() {
  const listings = useFeed<ServiceListing>(useMemo(() => serviceListingsQuery(true), []));
  const requests = useFeed<ServiceQuoteRequest>(useMemo(adminServiceRequestsQuery, []));
  const providerFeed = useFeed<UserProfile>(useMemo(serviceProvidersQuery, []));
  const [editing, setEditing] = useState<ServiceListing>();
  const providers = providerFeed.state === 'ready' ? providerFeed.records : [];
  const { busy, notice, run, showError } = useMarketplaceWrite();

  async function saveListing(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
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
      setEditing(undefined);
    }
  }

  return (
    <div className="space-y-5">
      <div className="grid items-start gap-5 lg:grid-cols-2">
        <SurfaceCard>
          <CardHeader title={editing ? 'Edit service listing' : 'Add service listing'} />
          {notice}
          <form key={editing?.id ?? 'new'} onSubmit={(event) => void saveListing(event)} className="space-y-3">
            <label className={labelClass}><span>Service title <span aria-hidden="true" className="text-[#B42318]">*</span></span>
              <input name="title" className={fieldClass} required minLength={2} maxLength={120} defaultValue={editing?.title} />
            </label>
            <label className={labelClass}><span>Provider name <span aria-hidden="true" className="text-[#B42318]">*</span></span>
              <input name="providerName" className={fieldClass} required minLength={2} maxLength={120} defaultValue={editing?.providerName} />
            </label>
            {!editing && (
              <label className={labelClass}><span>Provider account <span aria-hidden="true" className="text-[#B42318]">*</span></span>
                <select name="providerUid" className={fieldClass} required defaultValue="">
                  <option value="">Select a verified partner</option>
                  {providers.map((provider) => (
                    <option key={provider.uid} value={provider.uid}>
                      {provider.organisationName ? `${provider.organisationName} · ${provider.displayName}` : provider.displayName}
                    </option>
                  ))}
                </select>
              </label>
            )}
            {!editing && providerFeed.state === 'loading' && <p role="status" className={mutedClass}>Loading provider accounts…</p>}
            {!editing && providerFeed.state === 'error' && <p role="alert" className="text-sm text-[#B42318]">Could not load provider accounts.</p>}
            {!editing && providerFeed.state === 'ready' && !providers.length && (
              <p className={mutedClass}>A verified provider is required. Verify a partner in Accounts before adding a listing.</p>
            )}
            <label className={labelClass}>Category
              <select name="category" className={fieldClass} defaultValue={editing?.category}><CategoryOptions /></select>
            </label>
            <label className={labelClass}><span>Service location <span aria-hidden="true" className="text-[#B42318]">*</span></span>
              <input name="location" className={fieldClass} required minLength={2} maxLength={160} defaultValue={editing?.location} />
            </label>
            <label className={labelClass}><span>Description <span aria-hidden="true" className="text-[#B42318]">*</span></span>
              <textarea name="description" className={fieldClass} required minLength={10} maxLength={1000} rows={4} defaultValue={editing?.description} />
            </label>
            <label className="flex items-center gap-2 text-sm">
              <input name="active" type="checkbox" defaultChecked={editing?.active ?? true} /> Published in the directory
            </label>
            <div className="flex flex-wrap gap-2">
              <Button type="submit" size="sm" disabled={busy || (!editing && !providers.length)}>Save listing</Button>
              {editing && <Button size="sm" variant="secondary" disabled={busy} onClick={() => setEditing(undefined)}>Cancel edit</Button>}
            </div>
          </form>
        </SurfaceCard>
        <SurfaceCard>
          <CardHeader title="Service listings" />
          <FeedContents feed={listings} label="listings" empty="No services have been added yet.">
            {(records) => (
              <ul className="divide-y divide-[#E5E7EB]">
                {[...records].sort((a, b) => a.title.localeCompare(b.title)).map((listing) => (
                  <li key={listing.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                    <div>
                      <p className="font-semibold">{listing.title}</p>
                      <p className={mutedClass}>{listing.providerName} · {listing.location}</p>
                      <SemanticStatus tone={listing.active ? 'success' : 'neutral'} label={listing.active ? 'Published' : 'Hidden'} />
                    </div>
                    <Button size="sm" variant="secondary" disabled={busy} onClick={() => setEditing(listing)}>Edit listing</Button>
                  </li>
                ))}
              </ul>
            )}
          </FeedContents>
        </SurfaceCard>
      </div>
      <SurfaceCard>
        <CardHeader title="Marketplace quote requests" />
        <QuoteRequestList feed={requests} empty="No marketplace quote requests yet." />
      </SurfaceCard>
    </div>
  );
}


