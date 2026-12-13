import { AnimatePresence } from 'motion/react'
import { MovingRow } from '@/components/motion/MovingRow'
import { Button as UiButton } from '@/components/ui/button'
import { Input } from '@/components/ui/input';
import { notify, useConfirm } from '../design-system/components/Feedback';
import { getErrorMessage } from '../utils/errors';
import { formatDateRange, formatMoney, formatNumber, formatPercent, formatPlural } from '../utils/format';
import React, { useEffect, useMemo, useState } from 'react';
import {
  ShoppingBag,
  Plus,
  Minus,
  Trash2,
  Package,
  CheckCircle2,
  Search,
  Calendar,
} from 'lucide-react';
import { Exhibition, ExhibitorWorkspace } from '../firebase/kaptService';
import {
  computeAvailableStockForDates,
  EXCLUSIVES_CATEGORIES,
  ExclusivesCategory,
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
}: {
  workspace: ExhibitorWorkspace;
  exhibition: Exhibition | null;
  onOrderCompleted: () => Promise<void>;
}) {
  const { user } = useAuth();
  const confirm = useConfirm();
  const [products, setProducts] = useState<ExclusivesProduct[]>([]);
  const [activeOrders, setActiveOrders] = useState<RentalOrder[]>([]);
  const [myOrders, setMyOrders] = useState<RentalOrder[]>([]);
  const [categoryFilter, setCategoryFilter] = useState<'All' | ExclusivesCategory>('All');
  const [searchTerm, setSearchTerm] = useState('');
  const [cart, setCart] = useState<CartEntry[]>([]);
  const [selectedPackageName, setSelectedPackageName] = useState<string | undefined>(undefined);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [confirmMessage, setConfirmMessage] = useState<string | null>(null);

  const startDate = exhibition?.startDate || '2027-04-14';
  const endDate = exhibition?.endDate || '2027-04-16';

  const loadData = async () => {
    if (!user) return;
    setLoading(true);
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
      notify.error(getErrorMessage(err));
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

  const filteredProducts = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return products.filter((p) => {
      const matchesCat = categoryFilter === 'All' || p.category === categoryFilter;
      const matchesSearch =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q);
      return matchesCat && matchesSearch;
    });
  }, [products, categoryFilter, searchTerm]);

  const addToCart = (product: ExclusivesProduct) => {
    const avail = availabilityMap.get(product.id) ?? 0;
    setConfirmMessage(null);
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

  const handleSelectPackage = (pkg: RentalPackageSpec) => {
    const entries: CartEntry[] = [];
    for (const pid of pkg.productIds) {
      const prod = products.find((p) => p.id === pid);
      if (prod && (availabilityMap.get(prod.id) ?? 0) >= 1) {
        entries.push({ product: prod, quantity: 1 });
      }
    }
    if (entries.length === 0) return;
    setSelectedPackageName(pkg.name);
    setCart(entries);
    setConfirmMessage(null);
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

  const handleCheckout = async () => {
    if (!user || !exhibition || cart.length === 0) return;
    const itemCount = cart.reduce((sum, item) => sum + item.quantity, 0);
    const result = await confirm({
      title: 'Confirm rental checkout',
      description: `Confirm ordering ${formatPlural(itemCount, 'rental item')}? A 20% deposit totalling ${formatMoney(depositAmount)} will be invoiced; balance settles against your exhibition ledger.`,
      confirmLabel: 'Confirm order',
    });
    if (!result.confirmed) return;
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

  return (
    <div className="space-y-6">
      {/* Predefined Packages Strip */}
      <SurfaceCard>
        <CardHeader
          title="KAPT Exclusives rental packages"
          subtitle={`Date-locked availability for ${formatDateRange(startDate, endDate)} · Delivered directly to Stand ${workspace.standNumber || 'TBD'}.`}
        />
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {RENTAL_PACKAGES.map((pkg) => {
            const pkgItems = pkg.productIds
              .map((pid) => products.find((p) => p.id === pid))
              .filter((p): p is ExclusivesProduct => Boolean(p));
            const rawSum = pkgItems.reduce((s, p) => s + p.rentalPrice, 0);
            const bundlePrice = Math.round(rawSum * (1 - pkg.bundleDiscountPct / 100));
            const allInStock =
              pkgItems.length > 0 &&
              pkgItems.every((p) => (availabilityMap.get(p.id) ?? 0) >= 1);

            return (
              <MovingRow as="div" key={pkg.id}>
                <div
                  className="rounded-[16px] border border-[#E5E7EB] bg-[#F6F7F9] p-4 flex flex-col justify-between gap-3"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-display text-[15px] font-semibold text-[#111315]">
                        {pkg.name}
                      </span>
                      <span className="font-mono text-[12px] font-semibold text-[#15803D]">
                        Save {formatPercent(pkg.bundleDiscountPct)}
                      </span>
                    </div>
                    <p className="text-[13px] text-[#525866] mt-1.5 leading-relaxed">{pkg.subtitle}</p>
                  </div>

                  <div className="flex items-center justify-between pt-3 border-t border-[#E5E7EB]/80">
                    <div>
                      <span className="font-mono text-[18px] font-semibold text-[#111315] tabular-nums">
                        {formatMoney(bundlePrice)}
                      </span>
                      <span className="text-[12px] text-[#5B6270] ml-1.5">/ event</span>
                    </div>
                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={!allInStock || loading}
                      onClick={() => handleSelectPackage(pkg)}
                    >
                      <Package className="w-3.5 h-3.5" />
                      Load bundle
                    </Button>
                  </div>
                </div>
              </MovingRow>
            );
          })}
        </div>
      </SurfaceCard>

      {/* Main Catalog + Cart Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <SurfaceCard className="lg:col-span-8 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-[18px] font-semibold text-[#111315]">
                Equipment & furniture catalogue
              </h2>
              <p className="text-[13px] text-[#525866] mt-0.5 flex items-center gap-1.5 tabular-nums">
                <Calendar className="w-3.5 h-3.5" />
                Live stock checked against overlapping bookings for {formatDateRange(startDate, endDate)}
              </p>
            </div>
            <div className="relative w-full sm:w-56">
              <Search className="w-3.5 h-3.5 text-[#5B6270] absolute left-3 top-1/2 -translate-y-1/2" />
              <Input
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search equipment..."
                className="w-full h-9 pl-8 pr-3 rounded-[10px] border border-[#E5E7EB] bg-[#F6F7F9] text-[12px]"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {(['All', ...EXCLUSIVES_CATEGORIES] as const).map((cat) => {
              const active = categoryFilter === cat;
              return (
                <UiButton variant="plain" size="custom"
                  key={cat}
                  type="button"
                  onClick={() => setCategoryFilter(cat)}
                  className={`min-h-11 px-3 rounded-[10px] text-[12px] font-medium transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#111315] text-white'
                      : 'bg-[#F2F4F7] text-[#525866] hover:text-[#111315]'
                  }`}
                >
                  {cat}
                </UiButton>
              );
            })}
          </div>

          {loading ? (
            <div className="py-10 text-center text-[13px] text-[#525866]">
              Checking live KAPT Exclusives inventory...
            </div>
          ) : filteredProducts.length === 0 ? (
            <div className="py-10 text-center text-[13px] text-[#525866]">
              No equipment SKUs found in this category yet.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {filteredProducts.map((product) => {
                const avail = availabilityMap.get(product.id) ?? 0;
                const inCartQty = cart.find((c) => c.product.id === product.id)?.quantity ?? 0;
                const remainingSelectable = Math.max(0, avail - inCartQty);

                return (
                  <MovingRow as="div" key={product.id}>
                    <div
                      className="rounded-[16px] border border-[#E5E7EB] p-4 flex flex-col justify-between gap-3 bg-white"
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <span className="text-[12px] font-medium text-[#525866]">
                            {product.category}
                          </span>
                          <SemanticStatus
                            tone={avail > 2 ? 'success' : avail > 0 ? 'warning' : 'danger'}
                            label={avail > 0 ? `${formatNumber(avail)} available` : 'Unavailable'}
                          />
                        </div>
                        <h3 className="font-display text-[15px] font-semibold text-[#111315] mt-1.5">
                          {product.name}
                        </h3>
                        <p className="text-[13px] text-[#525866] mt-1 leading-relaxed">
                          {product.description}
                        </p>
                        <div className="text-[12px] font-mono text-[#5B6270] mt-2">
                          {product.dimensions}
                        </div>
                      </div>

                      <div className="pt-3 border-t border-[#F2F4F7] flex items-center justify-between gap-2">
                        <div>
                          <span className="font-mono text-[17px] font-semibold text-[#111315] tabular-nums">
                            {formatMoney(product.rentalPrice)}
                          </span>
                          <span className="text-[12px] text-[#5B6270] ml-1">/ event</span>
                        </div>
                        <Button
                          variant="primary"
                          size="sm"
                          disabled={remainingSelectable <= 0}
                          onClick={() => addToCart(product)}
                        >
                          <Plus className="w-3.5 h-3.5" />
                          {inCartQty > 0 ? `Add (${formatNumber(inCartQty)} in cart)` : 'Add'}
                        </Button>
                      </div>
                    </div>
                  </MovingRow>
                );
              })}
            </div>
          )}
        </SurfaceCard>

        {/* Cart & Checkout Summary */}
        <SurfaceCard className="lg:col-span-4 space-y-5 sticky top-20">
          <CardHeader
            title="Rental order cart"
            subtitle={`Delivering to ${workspace.companyName} · Stand ${workspace.standNumber || 'TBD'}`}
          />

          {confirmMessage && (
            <div className="rounded-[12px] bg-[#F0FDF4] border border-[#BBF7D0] p-3 text-[12px] text-[#15803D] flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{confirmMessage}</span>
            </div>
          )}

          <AnimatePresence initial={false}>{cart.length === 0 ? (
            <div className="py-8 text-center text-[13px] text-[#5B6270] space-y-2">
              <ShoppingBag className="w-6 h-6 mx-auto" />
              <div>Add furniture, electronics, or a turnkey package to reserve inventory.</div>
            </div>
          ) : (
            <React.Fragment key="filled">
              {selectedPackageName && (
                <div className="text-[12px] font-medium text-[#15803D] bg-[#F0FDF4] px-3 py-1.5 rounded-[8px]">
                  {selectedPackageName} applied (-{formatPercent(activePkgSpec?.bundleDiscountPct ?? 0)})
                </div>
              )}

              <div className="divide-y divide-[#F2F4F7] text-[13px]">
                <AnimatePresence propagate initial={false}>{cart.map((entry) => (
                  <MovingRow as="div" key={entry.product.id}>
                    <div className="py-2.5 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="font-medium text-[#111315] truncate">{entry.product.name}</div>
                        <div className="font-mono text-[12px] text-[#525866] tabular-nums">
                          {formatMoney(entry.product.rentalPrice)} × {entry.quantity}
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <UiButton variant="ghost" size="icon"
                          type="button"
                          aria-label="Decrease quantity"
                          onClick={() => adjustQty(entry.product.id, -1)}
                          className="h-11 w-11 rounded-[8px] border border-[#E5E7EB] flex items-center justify-center hover:bg-[#F6F7F9] cursor-pointer"
                        >
                          <Minus className="w-3 h-3" />
                        </UiButton>
                        <span className="w-6 text-center font-mono text-[12px] tabular-nums">
                          {entry.quantity}
                        </span>
                        <UiButton variant="ghost" size="icon"
                          type="button"
                          aria-label="Increase quantity"
                          onClick={() => adjustQty(entry.product.id, 1)}
                          className="h-11 w-11 rounded-[8px] border border-[#E5E7EB] flex items-center justify-center hover:bg-[#F6F7F9] cursor-pointer"
                        >
                          <Plus className="w-3 h-3" />
                        </UiButton>
                        <UiButton variant="ghost" size="icon"
                          type="button"
                          aria-label="Remove item"
                          onClick={() => adjustQty(entry.product.id, -entry.quantity)}
                          className="h-11 w-11 rounded-[8px] flex items-center justify-center text-[#5B6270] hover:text-[#DC2626] cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </UiButton>
                      </div>
                    </div>
                  </MovingRow>
                ))}</AnimatePresence>
              </div>

              <div className="border-t border-[#E5E7EB] pt-4 space-y-2 text-[13px]">
                <div className="flex justify-between text-[#525866]">
                  <span>Rental subtotal</span>
                  <span className="font-mono tabular-nums text-[#111315]">
                    {formatMoney(subtotal)}
                  </span>
                </div>
                <div className="flex justify-between text-[#525866]">
                  <span>Refundable security deposit (20%)</span>
                  <span className="font-mono tabular-nums text-[#111315]">
                    {formatMoney(depositAmount)}
                  </span>
                </div>
                <div className="flex justify-between font-semibold text-[#111315] pt-2 border-t border-[#F2F4F7]">
                  <span>Total commitment</span>
                  <span className="font-mono text-[16px] tabular-nums">
                    {formatMoney(totalPayable)}
                  </span>
                </div>
              </div>

              <Button
                variant="primary"
                className="w-full"
                disabled={submitting || !exhibition}
                onClick={handleCheckout}
              >
                {submitting ? 'Reserving equipment...' : 'Confirm rental order & sync budget'}
              </Button>
            </React.Fragment>
          )}</AnimatePresence>
        </SurfaceCard>
      </div>

      {/* Exhibitor Active Orders & Receipt Confirmation */}
      <SurfaceCard>
        <CardHeader
          title="My KAPT Exclusives rental orders"
          subtitle="Track logistics dispatch and confirm equipment condition on stand arrival."
        />
        {myOrders.length === 0 ? (
          <div className="py-8 text-center text-[13px] text-[#525866]">
            No equipment rental orders placed for this exhibition yet.
          </div>
        ) : (
          <div className="divide-y divide-[#F2F4F7] text-[13px]">
            {myOrders.map((ord) => (
              <MovingRow as="div" key={ord.id}>
                <div
                  className="py-4 flex flex-col md:flex-row md:items-center justify-between gap-4"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono font-semibold text-[#111315]">{ord.orderNumber}</span>
                      {ord.packageName && (
                        <span className="text-[12px] text-[#525866]">· {ord.packageName}</span>
                      )}
                      <span className="text-[12px] text-[#5B6270] tabular-nums">
                        · Stand {ord.standNumber} · {formatDateRange(ord.startDate, ord.endDate)}
                      </span>
                    </div>
                    <div className="text-[13px] text-[#525866]">{ord.itemSummary}</div>
                    {ord.conditionNotes && (
                      <div className="text-[12px] text-[#5B6270]">Condition: {ord.conditionNotes}</div>
                    )}
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <div className="text-right">
                      <div className="font-mono font-semibold text-[#111315] tabular-nums">
                        {formatMoney(ord.totalAmount)}
                      </div>
                      <div className="text-[12px] text-[#5B6270] tabular-nums">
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
    </div>
  );
}
