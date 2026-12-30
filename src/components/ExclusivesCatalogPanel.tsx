import {dashboardDesign} from '../design-system/rollout'
import { ListSkeleton } from './Skeletons';
import { getTenantProfile } from '../tenant/tenantProfile';
import {PackagePhoto, RentalPackageEditor} from './RentalPackageEditor'
import { AnimatePresence } from 'motion/react'
import { MovingRow } from '@/components/motion/MovingRow'
import { Button as UiButton } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { ExhibitorServiceDirectory } from './ServiceMarketplacePanel';
import { notify } from '../design-system/components/Feedback';
import { getErrorMessage } from '../utils/errors';
import { formatDateRange, formatMoney, formatNumber, formatPercent, formatPlural } from '../utils/format';
import { useCurrencyConverter, notifyCurrencyConversionUpdate } from '../utils/currencyConverter';
import React, { useEffect, useMemo, useState } from 'react';
import {
  ShoppingBag,
  Plus,
  Minus,
  Trash2,
  Package,
  CheckCircle2,
  ArrowUpRight,
  RotateCcw,
  Columns2,
  Check,
} from 'lucide-react';
import { Exhibition, ExhibitorWorkspace } from '../firebase/kaptService';
import {
  bulkConfirmRentalReceipts,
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
  subscribeMyRentalOrders,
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
  const [inventory, setProducts] = useState<ExclusivesProduct[]>([]);
  const [activeOrders, setActiveOrders] = useState<RentalOrder[]>([]);
  const [myOrders, setMyOrders] = useState<RentalOrder[]>([]);
  const [loadError, setLoadError] = useState('');
  const [cart, setCart] = useState<CartEntry[]>([]);
  const [selectedPackageName, setSelectedPackageName] = useState<string | undefined>(undefined);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [confirmMessage, setConfirmMessage] = useState<string | null>(null);
  const [confirmCheckoutInline, setConfirmCheckoutInline] = useState(false);
  const [confirmClearCartInline, setConfirmClearCartInline] = useState(false);
  const [selectedOrderIds, setSelectedOrderIds] = useState<string[]>([]);
  const [confirmBulkReceipt, setConfirmBulkReceipt] = useState(false);
  const [bulkConfirmingOrders, setBulkConfirmingOrders] = useState(false);
  const [inspectedOrderId, setInspectedOrderId] = useState<string | null>(null);

  const demo = demoRole==='exhibitor' || (import.meta.env.DEV && location.hostname==='localhost' &&
    user?.uid==='care-preview-customer' && workspace.id==='care-preview-workspace')
  const preview = demo && !inventory.length && !loading
  const products = preview ? demoRentalProducts : inventory
  const [cartPackage,setCartPackage] = useState<RentalPackageSpec>()
  const { formatConverted } = useCurrencyConverter()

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

  useEffect(() => {
    if (!user?.uid) return;
    const unsub = subscribeMyRentalOrders({
      ownerUid: user.uid,
      onData: (rows) => {
        setMyOrders(rows.filter((o) => o.workspaceId === workspace.id));
      },
    });
    return () => unsub();
  }, [user?.uid, workspace.id]);

  const availabilityMap = useMemo(() => {
    const map = new Map<string, number>();
    for (const p of products) {
      map.set(p.id, computeAvailableStockForDates(p, activeOrders, startDate, endDate));
    }
    return map;
  }, [products, activeOrders, startDate, endDate]);

  const addToCart = (product: ExclusivesProduct, quantity=1) => {
    const avail = availabilityMap.get(product.id) ?? 0;
    setConfirmMessage(null);
    setConfirmCheckoutInline(false);
    setConfirmClearCartInline(false);
    setSelectedPackageName(undefined);
    setCartPackage(undefined);
    setCart((prev) => {
      const existing = prev.find((item) => item.product.id === product.id);
      const currentQty = existing?.quantity ?? 0;
      const room=20-prev.reduce((sum,line)=>sum+line.quantity,0)
      const amount=Math.min(room,avail-currentQty,Math.floor(quantity))
      if (!(amount>0)) return prev;
      if (existing) {
        return prev.map((item) =>
          item.product.id === product.id ? { ...item, quantity: item.quantity + amount } : item
        );
      }
      return [...prev, { product, quantity: amount }];
    });
    notifyCurrencyConversionUpdate({ source: 'amount', label: 'Rental cart updated' });
  };

  const adjustQty = (productId: string, delta: number) => {
    const avail = availabilityMap.get(productId) ?? 0;
    setSelectedPackageName(undefined);
    setConfirmCheckoutInline(false);
    setCart((prev) =>
      prev
        .map((item) => {
          if (item.product.id !== productId) return item;
          const next = Math.min(avail, item.quantity + delta);
          return { ...item, quantity: next };
        })
        .filter((item) => item.quantity > 0)
    );
    notifyCurrencyConversionUpdate({ source: 'amount', label: 'Rental quantity updated' });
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

  const applyReorderPreset = (order: RentalOrder) => {
    if (!startDate || !endDate) {
      notify.error('Exhibition dates are required to check live rental availability.');
      return;
    }
    const counts = new Map<string, number>();
    for (const pid of order.productIds) {
      counts.set(pid, (counts.get(pid) ?? 0) + 1);
    }
    const nextEntries: CartEntry[] = [];
    let totalAdded = 0;
    for (const [pid, desiredQty] of counts.entries()) {
      const product = products.find((p) => p.id === pid);
      if (!product) continue;
      const avail = availabilityMap.get(pid) ?? 0;
      const qty = Math.min(desiredQty, avail, 20 - totalAdded);
      if (qty > 0) {
        nextEntries.push({ product, quantity: qty });
        totalAdded += qty;
      }
    }
    if (nextEntries.length === 0) {
      notify.error('Items from that order are currently unavailable for these show dates.');
      return;
    }
    setCart(nextEntries);
    setCartPackage(undefined);
    setSelectedPackageName(undefined);
    setConfirmMessage(null);
    setConfirmCheckoutInline(false);
    setConfirmClearCartInline(false);
    notifyCurrencyConversionUpdate({ source: 'amount', label: 'Reorder amounts loaded' });
    window.location.hash = 'exhibitor/exclusives/cart';
    notify.success('Equipment loaded to cart', `Copied ${formatPlural(totalAdded, 'item')} from ${order.orderNumber}`);
  };

  const applyStandardPackagePreset = (pkg: RentalPackageSpec) => {
    if (!startDate || !endDate) return;
    const entries: CartEntry[] = [];
    for (const pid of pkg.productIds) {
      const product = products.find((p) => p.id === pid);
      if (!product || (availabilityMap.get(pid) ?? 0) < 1) continue;
      entries.push({ product, quantity: 1 });
    }
    if (entries.length === 0) return;
    const isFullBundle = entries.length === pkg.productIds.length;
    setCart(entries);
    setCartPackage(pkg);
    setSelectedPackageName(isFullBundle ? pkg.name : undefined);
    setConfirmMessage(null);
    setConfirmCheckoutInline(false);
    setConfirmClearCartInline(false);
    notifyCurrencyConversionUpdate({ source: 'amount', label: `${pkg.name} applied` });
    notify.success(`${pkg.name} loaded`, isFullBundle ? `${formatPercent(pkg.bundleDiscountPct)} bundle discount active` : 'Available items added');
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
    if (!confirmCheckoutInline) {
      setConfirmCheckoutInline(true);
      setConfirmClearCartInline(false);
      return;
    }
    if (cart.some(entry=>demoRentalProducts.includes(entry.product))) {
      setConfirmCheckoutInline(false);
      setConfirmMessage('Demo preview complete. No order was placed or billed.');
      return;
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
      setConfirmCheckoutInline(false);
      setConfirmMessage(
        'Rental order confirmed, synced to your Exhibition Budget under Equipment rentals, and logged to notifications & audit history.'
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
    try {
      await updateRentalOrderStatus({
        order,
        status: 'In use',
        actorUid: user.uid,
        actorName: user.displayName || workspace.companyName,
        isAdminAction: false,
      });
      setSelectedOrderIds((prev) => prev.filter((id) => id !== order.id));
      notify.success('Delivery receipt confirmed', `${order.orderNumber} marked In use and logged.`);
      await loadData();
    } catch (err) {
      notify.error(getErrorMessage(err));
    }
  };

  const handleBulkReceiptConfirm = async () => {
    if (!user || bulkConfirmingOrders) return;
    const targets = myOrders.filter((o) => selectedOrderIds.includes(o.id) && o.status === 'Delivered');
    if (targets.length === 0) return;
    setBulkConfirmingOrders(true);
    try {
      const result = await bulkConfirmRentalReceipts({
        orders: targets,
        actorUid: user.uid,
        actorName: user.displayName || workspace.companyName,
      });
      setSelectedOrderIds([]);
      setConfirmBulkReceipt(false);
      notify.success(
        `Confirmed ${formatPlural(result.confirmedCount, 'delivery receipt')}`,
        'Audit log entries and notifications recorded.'
      );
      await loadData();
    } catch (err) {
      notify.error(getErrorMessage(err));
    } finally {
      setBulkConfirmingOrders(false);
    }
  };

  const deliveredOrders = useMemo(
    () => myOrders.filter((o) => o.status === 'Delivered'),
    [myOrders]
  );

  if (!user) return null
  return <>
  <ExhibitorServiceDirectory workspace={workspace} userId={user.uid} canRequest={canRequest}
    verified={user.emailVerified} demo={demo}
    rentals={{
      products, loading, loadError, retry: loadData,
      dates: startDate && endDate ? formatDateRange(startDate,endDate) : '',
      remaining: product => startDate && endDate
        ? Math.max(0, (availabilityMap.get(product.id) ?? 0) - (cart.find(item => item.product.id === product.id)?.quantity ?? 0))
        : 0,
      add: addToCart, count: itemCount, preview, stock:availabilityMap,
      packageEditor: (id,favourite) => {
        const editing = RENTAL_PACKAGES.find(pkg=>pkg.id===id)
        if (!editing) return <p role="status">Package unavailable.</p>
        if (loading) return <p role="status">Checking stock…</p>
        if (loadError && !preview) return <Button onClick={loadData}>Retry loading equipment</Button>
        return <RentalPackageEditor key={id} pkg={editing} products={products} favourite={favourite}
          stock={startDate && endDate ? availabilityMap : new Map()}
          initial={cartPackage===editing && cart.length ? cart : undefined}
          preview={preview} replacing={cart.length>0}
          onApply={(entries,standard)=>{
            setCart(entries)
            setCartPackage(editing)
            setSelectedPackageName(standard ? editing.name : undefined)
            setConfirmMessage(null)
            setConfirmCheckoutInline(false)
            setConfirmClearCartInline(false)
            notifyCurrencyConversionUpdate({ source: 'amount', label: `${editing.name} updated` })
            window.location.hash='exhibitor/exclusives/cart'
          }}/>
      },
      packages: RENTAL_PACKAGES,
      bundle: (pkg) => {
            const pkgItems = pkg.productIds
              .map((pid) => products.find((p) => p.id === pid))
              .filter((p): p is ExclusivesProduct => Boolean(p));
            const rawSum = pkgItems.reduce((s, p) => s + p.rentalPrice, 0);
            const bundlePrice = rawSum - Math.round(rawSum * pkg.bundleDiscountPct / 100)
            const complete = pkgItems.length === pkg.productIds.length &&
              pkgItems.every(p=>(availabilityMap.get(p.id)??0)>0)
            return <button type="button" key={pkg.id} disabled={loading || submitting}
              onClick={()=>window.location.hash='exhibitor/exclusives/package/'+pkg.id}
              className="group flex min-w-0 flex-col overflow-hidden rounded-2xl border border-border bg-card text-left shadow-sm transition-shadow duration-100 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60">
              <span className="relative flex aspect-[4/3] w-full items-center overflow-hidden bg-secondary/40">
                <span className="absolute inset-0">
                  <PackagePhoto pkg={pkg} className="h-full w-full object-cover" />
                </span>
                <div className="absolute inset-x-3 top-3 flex items-start justify-between gap-2">
                  <span className="inline-flex rounded-full bg-card/92 px-3 py-1 text-xs font-semibold text-foreground shadow-sm backdrop-blur">Rental package</span>
                  <span className="inline-flex rounded-full bg-success-soft px-3 py-1 text-xs font-semibold text-success shadow-sm">Save {formatPercent(pkg.bundleDiscountPct)}</span>
                </div>
              </span>
              <span className="flex w-full flex-1 flex-col gap-4 p-4">
                <span className="space-y-2">
                  <span className="block text-[11px] font-semibold uppercase tracking-wide text-subtle">Rental package</span>
                  <span className="block font-display text-base font-semibold leading-snug text-foreground [overflow-wrap:anywhere]">{pkg.name}</span>
                  <span className="block text-sm leading-relaxed text-muted-foreground [overflow-wrap:anywhere]">{pkg.subtitle}</span>
                </span>
                <span className="mt-auto flex items-end justify-between gap-4 border-t border-border/60 pt-3">
                  <span className="min-w-0">
                    <span className="block text-xs text-subtle">{preview ? 'Demo package price' : 'Package price'}</span>
                    <span className="block text-sm font-semibold tabular-nums text-foreground">{loading ? 'Checking stock…' : complete ? formatMoney(bundlePrice) : 'Limited availability'}</span>
                    {!loading && complete && formatConverted(bundlePrice, 'USD') && (
                      <span className="block text-xs font-medium text-muted-foreground tabular-nums">{formatConverted(bundlePrice, 'USD')}</span>
                    )}
                    <span className="block text-xs text-muted-foreground">{!loading && complete ? `Per event · ${formatPlural(pkgItems.length, 'item')}` : 'For your exhibition dates'}</span>
                  </span>
                  <span className="inline-flex min-h-9 shrink-0 items-center gap-2 rounded-full bg-secondary px-3 py-2 text-sm font-medium text-foreground transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
                    Customize <ArrowUpRight size={15} aria-hidden="true" />
                  </span>
                </span>
              </span>
            </button>
      },
      cart: <>
        <SurfaceCard className="space-y-4">
          <CardHeader
            title="Rental order cart"
            subtitle={`Delivering to ${workspace.companyName} · Stand ${workspace.standNumber || 'TBD'}`}
            action={cart.length > 0 ? (
              <div className="flex flex-wrap items-center gap-2">
                {cartPackage && (
                  <Button variant="secondary" size="sm" disabled={submitting} onClick={()=>window.location.hash='exhibitor/exclusives/package/'+cartPackage.id}>
                    Edit package
                  </Button>
                )}
                <Button variant="ghost" size="sm" disabled={submitting} onClick={() => {
                  setConfirmClearCartInline((v) => !v);
                  setConfirmCheckoutInline(false);
                }}>
                  Clear cart
                </Button>
              </div>
            ) : undefined}
          />

          {preview && <p className="text-sm">Demo inventory · No orders or payments will be made.</p>}
          {confirmClearCartInline && cart.length > 0 && (
            <div role="alert" className="rounded-xl border border-warning bg-warning-soft p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-sm">
              <span className="font-medium text-foreground">
                Remove all {formatPlural(itemCount, 'item')} from your rental cart?
              </span>
              <div className="flex items-center gap-2 shrink-0">
                <Button type="button" variant="secondary" size="sm" onClick={() => setConfirmClearCartInline(false)}>
                  Keep items
                </Button>
                <Button type="button" variant="primary" size="sm" onClick={() => {
                  setCart([]);
                  setCartPackage(undefined);
                  setSelectedPackageName(undefined);
                  setConfirmClearCartInline(false);
                }}>
                  Clear cart
                </Button>
              </div>
            </div>
          )}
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
              description="Equipment you add for this exhibition will appear here, or load a preset kit in one click."
              action={
                <div className="flex flex-wrap items-center justify-center gap-2">
                  <Button id="browse-empty-rental-cart" variant="secondary" onClick={browseEquipment}>Browse equipment rentals</Button>
                  {RENTAL_PACKAGES[0] && (
                    <Button
                      type="button"
                      variant="primary"
                      disabled={loading || !startDate || !endDate}
                      onClick={() => applyStandardPackagePreset(RENTAL_PACKAGES[0])}
                    >
                      Quick fill: {RENTAL_PACKAGES[0].name}
                    </Button>
                  )}
                  {myOrders[0] && (
                    <Button
                      type="button"
                      variant="secondary"
                      disabled={loading || !startDate || !endDate}
                      onClick={() => applyReorderPreset(myOrders[0])}
                    >
                      <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                      Duplicate {myOrders[0].orderNumber}
                    </Button>
                  )}
                </div>
              }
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
                          {formatMoney(entry.product.rentalPrice)} × {entry.quantity} · Line {formatMoney(entry.product.rentalPrice * entry.quantity)}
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
                  <span className="text-right font-mono tabular-nums text-foreground">
                    {formatMoney(subtotal)}
                    {formatConverted(subtotal, 'USD') && (
                      <span className="ml-2 text-xs text-muted-foreground">({formatConverted(subtotal, 'USD')})</span>
                    )}
                  </span>
                </div>
                <div className="flex justify-between text-muted-foreground">
                  <span>Refundable security deposit (20%)</span>
                  <span className="text-right font-mono tabular-nums text-foreground">
                    {formatMoney(depositAmount)}
                    {formatConverted(depositAmount, 'USD') && (
                      <span className="ml-2 text-xs text-muted-foreground">({formatConverted(depositAmount, 'USD')})</span>
                    )}
                  </span>
                </div>
                <div className="flex justify-between font-semibold text-foreground pt-2 border-t border-secondary">
                  <span>Total commitment</span>
                  <span className="text-right font-mono text-base tabular-nums">
                    {formatMoney(totalPayable)}
                    {formatConverted(totalPayable, 'USD') && (
                      <span className="block text-xs font-normal text-muted-foreground">{formatConverted(totalPayable, 'USD')}</span>
                    )}
                  </span>
                </div>
              </div>

              {confirmCheckoutInline ? (
                <div role="alert" className="rounded-xl border border-warning bg-warning-soft p-4 space-y-2 text-sm">
                  <div className="font-medium text-foreground">
                    Confirm ordering {formatPlural(itemCount, 'rental item')}? A 20% refundable deposit totalling{' '}
                    <span className="font-mono font-semibold tabular-nums">{formatMoney(depositAmount)}</span> will be invoiced and{' '}
                    <span className="font-mono font-semibold tabular-nums">{formatMoney(totalPayable)}</span> will sync to your exhibition budget.
                  </div>
                  <div className="flex flex-wrap items-center justify-end gap-2">
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      disabled={submitting}
                      onClick={() => setConfirmCheckoutInline(false)}
                    >
                      Review cart
                    </Button>
                    <Button
                      type="button"
                      variant="primary"
                      size="sm"
                      loading={submitting}
                      onClick={() => void handleCheckout()}
                    >
                      <Check className="w-3.5 h-3.5" aria-hidden="true" />
                      Confirm &amp; place order
                    </Button>
                  </div>
                </div>
              ) : (
                <Button
                  variant="primary"
                  className="w-full"
                  disabled={submitting || !exhibition || !startDate || !endDate}
                  onClick={() => void handleCheckout()}
                >
                  {submitting ? 'Reserving equipment...' : 'Confirm rental order & sync budget'}
                </Button>
              )}
            </React.Fragment>
          )}</AnimatePresence>
        </SurfaceCard>
      </>,
      ordersEmpty: !loading && !loadError && !myOrders.length,
      orders: <>
      {/* Exhibitor Active Orders & Receipt Confirmation */}
      <SurfaceCard className="space-y-4">
        <CardHeader
          title={dashboardDesign==='current'?'Rental orders':`My ${getTenantProfile().name} Exclusives rental orders`}
          subtitle={dashboardDesign==='current'?undefined:"Track live logistics dispatch, inspect itemized breakdowns, and confirm equipment arrival in bulk or individually."}
          action={deliveredOrders.length > 0 ? (
            <SemanticStatus
              tone="warning"
              label={`${formatNumber(deliveredOrders.length)} awaiting receipt`}
            />
          ) : undefined}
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
          <div className="space-y-4">
            {deliveredOrders.length > 0 && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-secondary/40 p-4 text-sm">
                <div className="flex items-center gap-2">
                  <Checkbox
                    aria-label="Select all delivered rental orders"
                    checked={deliveredOrders.every((o) => selectedOrderIds.includes(o.id))}
                    disabled={bulkConfirmingOrders}
                    onCheckedChange={(checked) => {
                      setSelectedOrderIds(checked ? deliveredOrders.map((o) => o.id) : []);
                      setConfirmBulkReceipt(false);
                    }}
                  />
                  <span className="font-medium text-foreground tabular-nums">
                    {selectedOrderIds.length > 0
                      ? `${formatPlural(selectedOrderIds.length, 'delivered order')} selected`
                      : `${formatPlural(deliveredOrders.length, 'delivered order')} ready to confirm receipt`}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {selectedOrderIds.length === 0 ? (
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={() => setSelectedOrderIds(deliveredOrders.map((o) => o.id))}
                    >
                      Select all delivered
                    </Button>
                  ) : (
                    <>
                      <Button
                        type="button"
                        variant="primary"
                        size="sm"
                        disabled={bulkConfirmingOrders}
                        onClick={() => setConfirmBulkReceipt(true)}
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                        Confirm receipt ({formatNumber(selectedOrderIds.length)})
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        disabled={bulkConfirmingOrders}
                        onClick={() => {
                          setSelectedOrderIds([]);
                          setConfirmBulkReceipt(false);
                        }}
                      >
                        Clear
                      </Button>
                    </>
                  )}
                </div>
              </div>
            )}

            {confirmBulkReceipt && selectedOrderIds.length > 0 && (
              <div role="alert" className="rounded-xl border border-warning bg-warning-soft p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-sm">
                <span className="font-medium text-foreground">
                  Confirm stand delivery for {formatPlural(selectedOrderIds.length, 'selected order')} and mark as{' '}
                  <span className="font-semibold">In use</span>? Audit logs and notifications will be recorded.
                </span>
                <div className="flex items-center gap-2 shrink-0">
                  <Button type="button" variant="secondary" size="sm" disabled={bulkConfirmingOrders} onClick={() => setConfirmBulkReceipt(false)}>
                    Cancel
                  </Button>
                  <Button type="button" variant="primary" size="sm" loading={bulkConfirmingOrders} onClick={() => void handleBulkReceiptConfirm()}>
                    Confirm selected
                  </Button>
                </div>
              </div>
            )}

            <div className="divide-y divide-secondary text-sm">
              {myOrders.map((ord) => {
                const isDelivered = ord.status === 'Delivered';
                const isSelected = selectedOrderIds.includes(ord.id);
                const isInspected = inspectedOrderId === ord.id;
                return (
                  <MovingRow as="div" key={ord.id}>
                    <div className="py-4 space-y-2">
                      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                        <div className="flex items-start gap-2 min-w-0">
                          {isDelivered && (
                            <label className="pt-1 flex items-center cursor-pointer">
                              <Checkbox
                                checked={isSelected}
                                disabled={bulkConfirmingOrders}
                                aria-label={`Select delivered order ${ord.orderNumber}`}
                                onCheckedChange={(checked) => {
                                  setSelectedOrderIds((prev) =>
                                    checked ? [...prev.filter((id) => id !== ord.id), ord.id] : prev.filter((id) => id !== ord.id)
                                  );
                                  setConfirmBulkReceipt(false);
                                }}
                              />
                            </label>
                          )}
                          <div className="space-y-1 min-w-0">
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
                        </div>

                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          <div className="text-right">
                            <div className="font-mono font-semibold text-foreground tabular-nums">
                              {formatMoney(ord.totalAmount)}
                            </div>
                            {formatConverted(ord.totalAmount, 'USD') && (
                              <div className="text-xs font-mono text-muted-foreground tabular-nums">
                                {formatConverted(ord.totalAmount, 'USD')}
                              </div>
                            )}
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
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            aria-expanded={isInspected}
                            onClick={() => setInspectedOrderId((prev) => (prev === ord.id ? null : ord.id))}
                          >
                            <Columns2 className="w-3.5 h-3.5" aria-hidden="true" />
                            {isInspected ? 'Hide details' : 'Details'}
                          </Button>
                          {isDelivered && (
                            <Button
                              variant="primary"
                              size="sm"
                              disabled={bulkConfirmingOrders}
                              onClick={() => void handleConfirmDeliveryReceipt(ord)}
                            >
                              Confirm receipt
                            </Button>
                          )}
                        </div>
                      </div>

                      {isInspected && (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 rounded-xl border border-border bg-background p-4 text-sm">
                          <div className="space-y-2">
                            <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                              Equipment &amp; delivery spec
                            </div>
                            <div className="flex justify-between gap-2">
                              <span className="text-subtle">Order reference</span>
                              <span className="font-mono font-medium text-foreground">{ord.orderNumber}</span>
                            </div>
                            <div className="flex justify-between gap-2">
                              <span className="text-subtle">Stand &amp; exhibition</span>
                              <span className="text-foreground text-right">Stand {ord.standNumber} · {ord.exhibitionName}</span>
                            </div>
                            <div className="flex justify-between gap-2">
                              <span className="text-subtle">Rental dates</span>
                              <span className="tabular-nums text-foreground">{formatDateRange(ord.startDate, ord.endDate)}</span>
                            </div>
                            <div className="pt-2 border-t border-border">
                              <div className="text-xs text-subtle">Included items ({formatNumber(ord.productIds.length)})</div>
                              <div className="text-foreground mt-1">{ord.itemSummary}</div>
                            </div>
                          </div>
                          <div className="space-y-2">
                            <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                              Ledger &amp; audit sync
                            </div>
                            <div className="flex justify-between gap-2">
                              <span className="text-subtle">Rental subtotal</span>
                              <span className="font-mono tabular-nums text-foreground">{formatMoney(ord.subtotal)}</span>
                            </div>
                            <div className="flex justify-between gap-2">
                              <span className="text-subtle">Refundable deposit (20%)</span>
                              <span className="font-mono tabular-nums text-foreground">{formatMoney(ord.depositAmount)}</span>
                            </div>
                            <div className="flex justify-between gap-2 font-semibold">
                              <span className="text-foreground">Budget commitment</span>
                              <span className="font-mono tabular-nums text-foreground">{formatMoney(ord.totalAmount)}</span>
                            </div>
                            <div className="pt-2 border-t border-border flex flex-wrap items-center justify-between gap-2">
                              <span className="text-xs text-success">Synced to Exhibition Budget · Audit &amp; alerts active</span>
                              <Button
                                type="button"
                                variant="secondary"
                                size="sm"
                                disabled={!startDate || !endDate}
                                onClick={() => applyReorderPreset(ord)}
                              >
                                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                                Reorder items
                              </Button>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  </MovingRow>
                );
              })}
            </div>
          </div>
        )}
      </SurfaceCard>
      </>,
    }}
  />

  </>
}

