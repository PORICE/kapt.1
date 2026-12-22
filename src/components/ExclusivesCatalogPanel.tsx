import { ListSkeleton } from './Skeletons';
import {PackagePhoto, RentalPackageEditor} from './RentalPackageEditor'
import { AnimatePresence } from 'motion/react'
import { MovingRow } from '@/components/motion/MovingRow'
import { Button as UiButton } from '@/components/ui/button'
import { ExhibitorServiceDirectory } from './ServiceMarketplacePanel';
import { notify, useConfirm } from '../design-system/components/Feedback';
import { getErrorMessage } from '../utils/errors';
import { formatDateRange, formatMoney, formatPercent, formatPlural } from '../utils/format';
import React, { useEffect, useMemo, useState } from 'react';
import {
  ShoppingBag,
  Plus,
  Minus,
  Trash2,
  Package,
  CheckCircle2,
  ArrowUpRight,
} from 'lucide-react';
import { Exhibition, ExhibitorWorkspace } from '../firebase/kaptService';
import {
  computeAvailableStockForDates,
  demoRentalProducts,
  ExclusivesProduct,
  listActiveRentalOrdersForAvailability,
  listExclusivesProducts,
  listMyRentalOrders,
  placeRentalOrder,
  RENTAL_PACKAGES,
  RentalOrder,
  RentalPackageSpec,
  updateRentalOrderStatus,
} from '../firebase/phase3Service';
import { useAuth } from '../firebase/authContext';
import {
  Button,
  CardHeader,
  EmptyState,
  ErrorState,
  SemanticStatus,
  SurfaceCard,
} from '../design-system/components/Primitives';

interface CartEntry {
  product: ExclusivesProduct;
  quantity: number;
}

export function ExclusivesCatalogPanel({
  workspace,
  exhibition,
  onOrderCompleted,
  canRequest,
}: {
  workspace: ExhibitorWorkspace;
  exhibition: Exhibition | null;
  canRequest: boolean;
  onOrderCompleted: () => Promise<void>;
}) {
  const { user, demoRole } = useAuth();
  const confirm = useConfirm();
  const [inventory, setProducts] = useState<ExclusivesProduct[]>([]);
  const [activeOrders, setActiveOrders] = useState<RentalOrder[]>([]);
  const [myOrders, setMyOrders] = useState<RentalOrder[]>([]);
  const [loadError, setLoadError] = useState('');
  const [cart, setCart] = useState<CartEntry[]>([]);
  const [selectedPackageName, setSelectedPackageName] = useState<string | undefined>(undefined);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [confirmMessage, setConfirmMessage] = useState<string | null>(null);

  const preview = demoRole==='exhibitor' && !inventory.length && !loading
  const products = preview ? demoRentalProducts : inventory
  const [cartPackage,setCartPackage] = useState<RentalPackageSpec>()

  const startDate = exhibition?.startDate || '';
  const endDate = exhibition?.endDate || '';

  const loadData = async () => {
    if (!user) return;
    setLoading(true);
    setLoadError('');
    try {
      const [prods, availOrders, mine] = await Promise.all([
        listExclusivesProducts(false),
        listActiveRentalOrdersForAvailability(),
        listMyRentalOrders(user.uid),
      ]);
      setProducts(prods);
      setActiveOrders(availOrders);
      setMyOrders(mine.filter((o) => o.workspaceId === workspace.id));
    } catch (err) {
      setLoadError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [workspace.id, user?.uid]);

  const availabilityMap = useMemo(() => {
    const map = new Map<string, number>();
    for (const p of products) {
      map.set(p.id, computeAvailableStockForDates(p, activeOrders, startDate, endDate));
    }
    return map;
  }, [products, activeOrders, startDate, endDate]);

  const addToCart = (product: ExclusivesProduct) => {
    const avail = availabilityMap.get(product.id) ?? 0;
    setConfirmMessage(null);
    setSelectedPackageName(undefined);
    setCartPackage(undefined);
    setCart((prev) => {
      const existing = prev.find((item) => item.product.id === product.id);
      const currentQty = existing?.quantity ?? 0;
      if (currentQty >= avail) return prev;
      if (existing) {
        return prev.map((item) =>
          item.product.id === product.id ? { ...item, quantity: item.quantity + 1 } : item
        );
      }
      return [...prev, { product, quantity: 1 }];
    });
  };

  const adjustQty = (productId: string, delta: number) => {
    const avail = availabilityMap.get(productId) ?? 0;
    setSelectedPackageName(undefined);
    setCart((prev) =>
      prev
        .map((item) => {
          if (item.product.id !== productId) return item;
          const next = Math.min(avail, item.quantity + delta);
          return { ...item, quantity: next };
        })
        .filter((item) => item.quantity > 0)
    );
  };

  const browseEquipment = () => { window.location.hash = 'exhibitor/exclusives/category/rentals'; };

  const removeCartEntry = (entry: CartEntry) => {
    const index = cart.findIndex(item => item.product.id === entry.product.id);
    const neighbour = cart[index + 1] ?? cart[index - 1];
    adjustQty(entry.product.id, -entry.quantity);
    requestAnimationFrame(() => {
      document.getElementById(neighbour ? 'rental-cart-line-' + neighbour.product.id : 'browse-empty-rental-cart')?.focus();
    });
  };

  const rawSubtotal = useMemo(
    () => cart.reduce((s, item) => s + item.product.rentalPrice * item.quantity, 0),
    [cart]
  );

  const activePkgSpec = RENTAL_PACKAGES.find((p) => p.name === selectedPackageName);
  const discountAmount = activePkgSpec
    ? Math.round((rawSubtotal * activePkgSpec.bundleDiscountPct) / 100)
    : 0;
  const subtotal = Math.max(0, rawSubtotal - discountAmount);
  const depositAmount = Math.round(subtotal * 0.2);
  const totalPayable = subtotal + depositAmount;

  // Rental orders store up to twenty individual inventory references.
  const itemCount = cart.reduce((sum, item) => sum + item.quantity, 0);
  const handleCheckout = async () => {
    if (!user || !exhibition || !startDate || !endDate || !itemCount || itemCount > 20 || submitting) return;
    const result = await confirm({
      title: 'Confirm rental checkout',
      description: `Confirm ordering ${formatPlural(itemCount, 'rental item')}? A 20% deposit totalling ${formatMoney(depositAmount)} will be invoiced; balance settles against your exhibition ledger.`,
      confirmLabel: 'Confirm order',
    });
    if (!result.confirmed) return;
    if (cart.some(entry=>demoRentalProducts.includes(entry.product))) {
      setConfirmMessage('Demo preview complete. No order was placed or billed.')
      return
    }
    setSubmitting(true);
    try {
      await placeRentalOrder({
        workspace,
        exhibition,
        ownerUid: user.uid,
        ownerEmail: user.email || '',
        items: cart,
        packageName: selectedPackageName,
        subtotal,
      });
      setCart([]);
      setCartPackage(undefined);
      setSelectedPackageName(undefined);
      setConfirmMessage(
        'Rental order confirmed and automatically synced to your Exhibition Budget under Equipment rentals.'
      );
      await loadData();
      await onOrderCompleted();
    } catch (err) {
      notify.error(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmDeliveryReceipt = async (order: RentalOrder) => {
    if (!user) return;
    await updateRentalOrderStatus({
      order,
      status: 'In use',
      actorUid: user.uid,
      actorName: user.displayName || workspace.companyName,
      isAdminAction: false,
    });
    await loadData();
  };

  if (!user) return null
  return <>
  <ExhibitorServiceDirectory workspace={workspace} userId={user.uid} canRequest={canRequest}
    verified={user.emailVerified} demo={demoRole === 'exhibitor'}
    rentals={{
      products, loading, loadError, retry: loadData,
      dates: startDate && endDate ? formatDateRange(startDate,endDate) : '',
      remaining: product => startDate && endDate
        ? Math.max(0, (availabilityMap.get(product.id) ?? 0) - (cart.find(item => item.product.id === product.id)?.quantity ?? 0))
        : 0,
      add: addToCart, count: itemCount,
      packageEditor: id => {
        const editing = RENTAL_PACKAGES.find(pkg=>pkg.id===id)
        if (!editing) return <p role="status">Package unavailable.</p>
        if (loading) return <p role="status">Checking stock…</p>
        if (loadError && !preview) return <Button onClick={loadData}>Retry loading equipment</Button>
        return <RentalPackageEditor key={id} pkg={editing} products={products}
          stock={startDate && endDate ? availabilityMap : new Map()}
          initial={cartPackage===editing && cart.length ? cart : undefined}
          preview={preview} replacing={cart.length>0}
          onApply={(entries,standard)=>{
            setCart(entries)
            setCartPackage(editing)
            setSelectedPackageName(standard ? editing.name : undefined)
            setConfirmMessage(null)
            window.location.hash='exhibitor/exclusives/cart'
          }}/>
      },
      bundles: () => <>
      {RENTAL_PACKAGES.map((pkg) => {
            const pkgItems = pkg.productIds
              .map((pid) => products.find((p) => p.id === pid))
              .filter((p): p is ExclusivesProduct => Boolean(p));
            const rawSum = pkgItems.reduce((s, p) => s + p.rentalPrice, 0);
            const bundlePrice = rawSum - Math.round(rawSum * pkg.bundleDiscountPct / 100)
            const complete = pkgItems.length === pkg.productIds.length &&
              pkgItems.every(p=>(availabilityMap.get(p.id)??0)>0)
            return <button type="button" key={pkg.id} disabled={loading || submitting}
              onClick={()=>window.location.hash='exhibitor/exclusives/package/'+pkg.id}
              className="group flex min-w-0 flex-col overflow-hidden rounded-2xl border border-border bg-card text-left shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60">
              <div className="relative overflow-hidden bg-secondary/40">
                <PackagePhoto pkg={pkg} className="aspect-[16/10] w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]" />
                <div className="absolute inset-x-3 top-3 flex items-start justify-between gap-2">
                  <span className="inline-flex rounded-full bg-card/92 px-2.5 py-1 text-xs font-semibold text-foreground shadow-sm backdrop-blur">Rental package</span>
                  <span className="inline-flex rounded-full bg-success-soft px-2.5 py-1 text-xs font-semibold text-success shadow-sm">Save {formatPercent(pkg.bundleDiscountPct)}</span>
                </div>
              </div>
              <div className="flex min-w-0 flex-1 flex-col gap-3 p-4">
                <div className="space-y-1">
                  <span className="block font-display text-lg font-semibold leading-snug text-foreground [overflow-wrap:anywhere]">{pkg.name}</span>
                  <span className="block text-sm leading-relaxed text-muted-foreground [overflow-wrap:anywhere]">{pkg.subtitle}</span>
                </div>
                <div className="mt-auto flex items-end justify-between gap-3 border-t border-border pt-3">
                  <div className="min-w-0">
                    <p className="text-xs text-subtle">{preview ? 'Demo package price' : 'Package price'}</p>
                    <p className="font-display text-xl font-semibold tabular-nums text-foreground">{loading ? 'Checking stock…' : complete ? formatMoney(bundlePrice) : 'Limited availability'}</p>
                    <p className="text-xs text-muted-foreground">{!loading && complete ? `Per event · ${formatPlural(pkgItems.length, 'item')}` : 'For your exhibition dates'}</p>
                  </div>
                  <span className="inline-flex min-h-10 shrink-0 items-center gap-2 rounded-full kapt-main-action px-4 text-sm font-medium text-primary-foreground">
                    Customize <ArrowUpRight size={15} aria-hidden="true" />
                  </span>
                </div>
              </div>
            </button>
          })}
      </>,
      cart: <>
        <SurfaceCard className="space-y-4">
          <CardHeader
            title="Rental order cart"
            subtitle={`Delivering to ${workspace.companyName} · Stand ${workspace.standNumber || 'TBD'}`}
          />

          {preview && <p className="text-sm">Demo inventory · No orders or payments will be made.</p>}
          {cartPackage && cart.length>0 && <Button variant="secondary" disabled={submitting} onClick={()=>window.location.hash='exhibitor/exclusives/package/'+cartPackage.id}>Edit package</Button>}
          {confirmMessage && (
            <div className="rounded-lg bg-success-soft border border-success-soft p-4 text-sm text-success flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-1" />
              <span>{confirmMessage}</span>
            </div>
          )}

          <AnimatePresence initial={false}>{cart.length === 0 ? (
            <EmptyState
              icon={<ShoppingBag className="w-6 h-6" aria-hidden="true" />}
              title="Your rental cart is empty"
              description="Equipment you add for this exhibition will appear here."
              action={<Button id="browse-empty-rental-cart" variant="secondary" onClick={browseEquipment}>Browse equipment rentals</Button>}
            />
          ) : (
            <React.Fragment key="filled">
              {selectedPackageName && (
                <div className="text-sm font-medium text-success bg-success-soft px-4 py-2 rounded-md">
                  {selectedPackageName} applied (-{formatPercent(activePkgSpec?.bundleDiscountPct ?? 0)})
                </div>
              )}

              <div className="divide-y divide-secondary text-sm">
                <AnimatePresence propagate initial={false}>{cart.map((entry) => (
                  <MovingRow as="div" key={entry.product.id}>
                    <div id={'rental-cart-line-' + entry.product.id} tabIndex={-1}
                      className="py-2 flex flex-col sm:flex-row sm:items-center justify-between gap-2 focus-visible:ring-2 focus-visible:ring-ring">
                      <div className="min-w-0">
                        <div className="font-medium text-foreground truncate">{entry.product.name}</div>
                        <div className="font-mono text-sm text-muted-foreground tabular-nums">
                          {formatMoney(entry.product.rentalPrice)} × {entry.quantity}
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <UiButton variant="ghost" size="icon"
                          type="button"
                          aria-label={entry.quantity === 1 ? `Remove last ${entry.product.name}` : `Decrease quantity of ${entry.product.name}`} disabled={submitting}
                          onClick={() => entry.quantity === 1 ? removeCartEntry(entry) : adjustQty(entry.product.id, -1)}
                          className="h-11 w-11 rounded-md border border-border flex items-center justify-center hover:bg-background cursor-pointer"
                        >
                          <Minus className="w-3 h-3" />
                        </UiButton>
                        <span className="w-6 text-center font-mono text-sm tabular-nums" aria-live="polite">
                          <span className="sr-only">{entry.product.name} quantity: </span>{entry.quantity}
                        </span>
                        <UiButton variant="ghost" size="icon"
                          type="button"
                          aria-label={`Increase quantity of ${entry.product.name}`}
                          disabled={submitting || itemCount >= 20 || entry.quantity >= (availabilityMap.get(entry.product.id) ?? 0)}
                          onClick={() => adjustQty(entry.product.id, 1)}
                          className="h-11 w-11 rounded-md border border-border flex items-center justify-center hover:bg-background cursor-pointer"
                        >
                          <Plus className="w-3 h-3" />
                        </UiButton>
                        <UiButton variant="ghost" size="icon"
                          type="button"
                          aria-label={`Remove ${entry.product.name} from cart`} disabled={submitting}
                          onClick={() => removeCartEntry(entry)}
                          className="h-11 w-11 rounded-md flex items-center justify-center text-subtle hover:text-danger cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </UiButton>
                      </div>
                    </div>
                  </MovingRow>
                ))}</AnimatePresence>
              </div>

              <div className="border-t border-border pt-4 space-y-2 text-sm">
                <div className="flex justify-between text-muted-foreground">
                  <span>Rental subtotal</span>
                  <span className="font-mono tabular-nums text-foreground">
                    {formatMoney(subtotal)}
                  </span>
                </div>
                <div className="flex justify-between text-muted-foreground">
                  <span>Refundable security deposit (20%)</span>
                  <span className="font-mono tabular-nums text-foreground">
                    {formatMoney(depositAmount)}
                  </span>
                </div>
                <div className="flex justify-between font-semibold text-foreground pt-2 border-t border-secondary">
                  <span>Total commitment</span>
                  <span className="font-mono text-base tabular-nums">
                    {formatMoney(totalPayable)}
                  </span>
                </div>
              </div>

              <Button
                variant="primary"
                className="w-full"
                disabled={submitting || !exhibition || !startDate || !endDate}
                onClick={handleCheckout}
              >
                {submitting ? 'Reserving equipment...' : 'Confirm rental order & sync budget'}
              </Button>
            </React.Fragment>
          )}</AnimatePresence>
        </SurfaceCard>
      </>,
      orders: <>
      {/* Exhibitor Active Orders & Receipt Confirmation */}
      <SurfaceCard>
        <CardHeader
          title="My KAPT Exclusives rental orders"
          subtitle="Track logistics dispatch and confirm equipment condition on stand arrival."
        />
        {loading ? (
          <ListSkeleton rows={3} label="Loading rental orders…" />
        ) : loadError ? (
          <ErrorState title="Rental history could not load" description="Retry to see your rental orders for this exhibition." onRetry={loadData} />
        ) : myOrders.length === 0 ? (
          <EmptyState
            icon={<Package className="w-6 h-6" aria-hidden="true" />}
            title="No rental orders yet"
            description="Your confirmed equipment rentals for this exhibition will appear here."
            action={<Button variant="secondary" onClick={browseEquipment}>Browse equipment rentals</Button>}
          />
        ) : (
          <div className="divide-y divide-secondary text-sm">
            {myOrders.map((ord) => (
              <MovingRow as="div" key={ord.id}>
                <div
                  className="py-4 flex flex-col md:flex-row md:items-center justify-between gap-4"
                >
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono font-semibold text-foreground">{ord.orderNumber}</span>
                      {ord.packageName && (
                        <span className="text-sm text-muted-foreground">· {ord.packageName}</span>
                      )}
                      <span className="text-sm text-subtle tabular-nums">
                        · Stand {ord.standNumber} · {formatDateRange(ord.startDate, ord.endDate)}
                      </span>
                    </div>
                    <div className="text-sm text-muted-foreground">{ord.itemSummary}</div>
                    {ord.conditionNotes && (
                      <div className="text-sm text-subtle">Condition: {ord.conditionNotes}</div>
                    )}
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <div className="text-right">
                      <div className="font-mono font-semibold text-foreground tabular-nums">
                        {formatMoney(ord.totalAmount)}
                      </div>
                      <div className="text-sm text-subtle tabular-nums">
                        incl. {formatMoney(ord.depositAmount)} deposit
                      </div>
                    </div>
                    <SemanticStatus
                      tone={
                        ord.status === 'In use' || ord.status === 'Delivered' || ord.status === 'Closed'
                          ? 'success'
                          : ord.status === 'Cancelled'
                          ? 'danger'
                          : 'warning'
                      }
                      label={ord.status}
                    />
                    {ord.status === 'Delivered' && (
                      <Button
                        variant="primary"
                        size="sm"
                        onClick={() => handleConfirmDeliveryReceipt(ord)}
                      >
                        Confirm receipt
                      </Button>
                    )}
                  </div>
                </div>
              </MovingRow>
            ))}
          </div>
        )}
      </SurfaceCard>
      </>,
    }}
  />

  </>
}
