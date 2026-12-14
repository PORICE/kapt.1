import { AnimatePresence } from 'motion/react'
import { MovingRow } from '@/components/motion/MovingRow'
import { Button as UiButton } from '@/components/ui/button'
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/table'
import { Pagination } from '@/components/ui/pagination'
import { Input } from '@/components/ui/input';
import React, { useEffect, useMemo, useState } from 'react';
import { ChevronDown, ChevronUp, Download, Filter, Search, Trash2 } from 'lucide-react';
import { notify, useConfirm } from './Feedback';
import { Drawer } from './Primitives';
import { formatNumber, formatPlural } from '../../utils/format';

/**
 * Reusable admin data table.
 *
 * Provides the operator-facing table capabilities that the Super Admin
 * modules were missing:
 * - full-text search across the rows,
 * - sortable columns (`aria-sort` exposed),
 * - facet filters with removable chips and a "Clear all" escape hatch,
 * - pagination with a selectable page size,
 * - multi-select with bulk actions and an affected-record preview,
 * - named saved views persisted in `localStorage`,
 * - CSV export of the currently filtered rows.
 *
 * The component is intentionally unopinionated about row rendering: callers
 * pass column definitions and receive a plain `<table>` with a caption, so
 * screen readers announce the table name and result count.
 */

export interface AdminTableColumn<T> {
  key: string;
  header: string;
  align?: 'left' | 'right';
  /** Value used for sorting. Omit to make the column unsortable. */
  sortValue?: (row: T) => string | number;
  render: (row: T) => React.ReactNode;
  cellClassName?: string;
  headerClassName?: string;
}

export interface AdminTableFacet<T> {
  key: string;
  label: string;
  options: { value: string; label: string }[];
  match: (row: T, value: string) => boolean;
}

export interface AdminTableBulkAction<T> {
  id: string;
  label: string;
  variant?: 'primary' | 'secondary' | 'ghost' | 'accent';
  /** When set, the operator confirms before the action runs. */
  confirm?: {
    title: string;
    description: (rows: T[]) => React.ReactNode;
    confirmLabel?: string;
    tone?: 'primary' | 'danger';
  };
  onRun: (rows: T[]) => Promise<void> | void;
}

export interface AdminTableCsvColumn<T> {
  header: string;
  value: (row: T) => string | number;
}

export interface AdminSavedView {
  id: string;
  name: string;
  query: string;
  sortKey: string | null;
  sortDirection: 'asc' | 'desc';
  facets: Record<string, string>;
  pageSize: number;
}

const ALL_FACET_VALUE = '__all__';

function escapeCsvValue(value: string | number): string {
  const text = String(value ?? '');
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

function downloadCsvFile(filename: string, headers: string[], rows: (string | number)[][]) {
  const csv = [headers.map(escapeCsvValue).join(','), ...rows.map((row) => row.map(escapeCsvValue).join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

function readSavedViews(storageKey: string): AdminSavedView[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(storageKey);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (view): view is AdminSavedView =>
        Boolean(view) && typeof view.name === 'string' && typeof view.id === 'string'
    );
  } catch {
    return [];
  }
}

export function AdminDataTable<T>({
  id,
  caption,
  rows,
  rowKey,
  columns,
  searchPlaceholder = 'Search records…',
  searchText,
  facets = [],
  selectable = false,
  bulkActions = [],
  csv,
  savedViewsStorageKey,
  defaultPageSize = 10,
  pageSizeOptions = [10, 25, 50],
  defaultSortKey,
  defaultSortDirection = 'asc',
  emptyMessage = 'No records match the current filters.',
  actionsHeader = 'Actions',
  renderActions,
  onBulkComplete,
  renderDetail,
}: {
  id: string;
  caption: string;
  rows: T[];
  rowKey: (row: T) => string;
  columns: AdminTableColumn<T>[];
  searchPlaceholder?: string;
  searchText: (row: T) => string;
  facets?: AdminTableFacet<T>[];
  selectable?: boolean;
  bulkActions?: AdminTableBulkAction<T>[];
  csv?: { filename: string; columns: AdminTableCsvColumn<T>[] };
  savedViewsStorageKey?: string;
  defaultPageSize?: number;
  pageSizeOptions?: number[];
  defaultSortKey?: string;
  defaultSortDirection?: 'asc' | 'desc';
  emptyMessage?: string;
  actionsHeader?: string;
  renderActions?: (row: T) => React.ReactNode;
  onBulkComplete?: (actionId: string, rows: T[]) => void;
  /** Optional detail drawer content for a row (full context + history). */
  renderDetail?: (row: T) => React.ReactNode;
}) {
  const [query, setQuery] = useState('');
  const [sortKey, setSortKey] = useState<string | null>(defaultSortKey ?? null);
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>(defaultSortDirection);
  const [facetValues, setFacetValues] = useState<Record<string, string>>({});
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(defaultPageSize);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [savedViews, setSavedViews] = useState<AdminSavedView[]>([]);
  const [activeViewId, setActiveViewId] = useState<string | null>(null);
  const [savingView, setSavingView] = useState(false);
  const [viewName, setViewName] = useState('');
  const [busyActionId, setBusyActionId] = useState<string | null>(null);
  const [detailRow, setDetailRow] = useState<T | null>(null);
  const confirm = useConfirm();

  useEffect(() => {
    if (!savedViewsStorageKey) return;
    setSavedViews(readSavedViews(savedViewsStorageKey));
  }, [savedViewsStorageKey]);

  const filteredRows = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return rows.filter((row) => {
      if (needle && !searchText(row).toLowerCase().includes(needle)) return false;
      for (const facet of facets) {
        const value = facetValues[facet.key];
        if (value && value !== ALL_FACET_VALUE && !facet.match(row, value)) return false;
      }
      return true;
    });
  }, [rows, query, searchText, facets, facetValues]);

  const sortedRows = useMemo(() => {
    if (!sortKey) return filteredRows;
    const column = columns.find((candidate) => candidate.key === sortKey);
    if (!column?.sortValue) return filteredRows;
    const direction = sortDirection === 'asc' ? 1 : -1;
    return [...filteredRows].sort((a, b) => {
      const left = column.sortValue!(a);
      const right = column.sortValue!(b);
      if (typeof left === 'number' && typeof right === 'number') return (left - right) * direction;
      return String(left).localeCompare(String(right), undefined, { numeric: true }) * direction;
    });
  }, [filteredRows, sortKey, sortDirection, columns]);

  const totalPages = Math.max(1, Math.ceil(sortedRows.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const pageRows = sortedRows.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  // Drop selections for rows that are no longer visible so the bulk bar can
  // never act on a record the operator cannot see.
  useEffect(() => {
    setSelected((current) => {
      if (current.size === 0) return current;
      const visible = new Set(filteredRows.map(rowKey));
      const next = new Set([...current].filter((key) => visible.has(key)));
      return next.size === current.size ? current : next;
    });
  }, [filteredRows, rowKey]);

  const activeFacetCount = Object.values(facetValues).filter(
    (value) => value && value !== ALL_FACET_VALUE
  ).length;

  const clearAll = () => {
    setQuery('');
    setFacetValues({});
    setPage(1);
    setActiveViewId(null);
  };

  const toggleSort = (key: string) => {
    if (sortKey === key) {
      setSortDirection((direction) => (direction === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDirection('asc');
    }
    setPage(1);
    setActiveViewId(null);
  };

  const toggleRow = (key: string) => {
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const allFilteredSelected =
    filteredRows.length > 0 && filteredRows.every((row) => selected.has(rowKey(row)));

  const toggleSelectAll = () => {
    setSelected((current) => {
      const next = new Set(current);
      if (allFilteredSelected) {
        filteredRows.forEach((row) => next.delete(rowKey(row)));
      } else {
        filteredRows.forEach((row) => next.add(rowKey(row)));
      }
      return next;
    });
  };

  const selectedRows = useMemo(
    () => filteredRows.filter((row) => selected.has(rowKey(row))),
    [filteredRows, selected, rowKey]
  );

  const runBulkAction = async (action: AdminTableBulkAction<T>) => {
    if (selectedRows.length === 0) return;
    if (action.confirm) {
      const result = await confirm({
        title: action.confirm.title,
        description: action.confirm.description(selectedRows),
        confirmLabel: action.confirm.confirmLabel,
        tone: action.confirm.tone,
      });
      if (!result.confirmed) return;
    }
    setBusyActionId(action.id);
    try {
      await action.onRun(selectedRows);
      onBulkComplete?.(action.id, selectedRows);
      setSelected(new Set());
    } catch (err) {
      notify.error(
        err instanceof Error ? err.message : 'The bulk action could not be completed.',
        'No further records were changed. Try the action again on fewer records.'
      );
    } finally {
      setBusyActionId(null);
    }
  };

  const applySavedView = (view: AdminSavedView) => {
    setQuery(view.query);
    setSortKey(view.sortKey);
    setSortDirection(view.sortDirection);
    setFacetValues(view.facets ?? {});
    setPageSize(view.pageSize);
    setPage(1);
    setActiveViewId(view.id);
  };

  const saveCurrentView = () => {
    if (!savedViewsStorageKey) return;
    const name = viewName.trim();
    if (!name) return;
    const view: AdminSavedView = {
      id: `${Date.now().toString(36)}`,
      name,
      query,
      sortKey,
      sortDirection,
      facets: facetValues,
      pageSize,
    };
    const next = [...savedViews.filter((candidate) => candidate.name !== name), view];
    setSavedViews(next);
    window.localStorage.setItem(savedViewsStorageKey, JSON.stringify(next));
    setActiveViewId(view.id);
    setViewName('');
    setSavingView(false);
  };

  const deleteSavedView = (viewId: string) => {
    if (!savedViewsStorageKey) return;
    const next = savedViews.filter((view) => view.id !== viewId);
    setSavedViews(next);
    window.localStorage.setItem(savedViewsStorageKey, JSON.stringify(next));
    if (activeViewId === viewId) setActiveViewId(null);
  };

  const exportCsv = () => {
    if (!csv) return;
    downloadCsvFile(
      csv.filename,
      csv.columns.map((column) => column.header),
      sortedRows.map((row) => csv.columns.map((column) => column.value(row)))
    );
  };

  const allColumns: AdminTableColumn<T>[] = renderActions
    ? [
        ...columns,
        {
          key: '__actions',
          header: actionsHeader,
          align: 'right',
          render: (row) => <div className="flex justify-end">{renderActions(row)}</div>,
        },
      ]
    : columns;

  const detailColumns: AdminTableColumn<T>[] = renderDetail
    ? [
        ...columns,
        {
          key: '__detail',
          header: 'Details',
          align: 'right',
          render: (row) => (
            <UiButton variant="outline" size="sm"
              type="button"
              onClick={() => setDetailRow(row)}
            >
              View details
            </UiButton>
          ),
        },
      ]
    : allColumns;

  const tableContent = (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-[220px] flex-1">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#5B6270]"
              aria-hidden="true"
            />
            <Input
              type="search"
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                setPage(1);
                setActiveViewId(null);
              }}
              placeholder={searchPlaceholder}
              aria-label={`${caption}: search`}
              className="min-h-11 w-full rounded-[10px] border border-[#E5E7EB] bg-white pl-8 pr-3 text-[13px] text-[#111315] placeholder:text-[#5B6270] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#111315]"
            />
          </div>

          {facets.map((facet) => (
            <div key={facet.key} className="relative inline-flex items-center">
              <Filter
                className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-[#525866]"
                aria-hidden="true"
              />
              <select
                aria-label={`${caption}: filter by ${facet.label}`}
                value={facetValues[facet.key] ?? ALL_FACET_VALUE}
                onChange={(event) => {
                  setFacetValues((current) => ({ ...current, [facet.key]: event.target.value }));
                  setPage(1);
                  setActiveViewId(null);
                }}
                className="min-h-11 appearance-none rounded-[10px] border border-[#E5E7EB] bg-white pl-8 pr-8 text-[13px] font-medium text-[#111315] hover:bg-[#F9FAFB] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#111315]"
              >
                <option value={ALL_FACET_VALUE}>{facet.label}: All</option>
                {facet.options.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute right-2.5 h-3.5 w-3.5 text-[#525866]" aria-hidden="true" />
            </div>
          ))}

          {csv && (
            <UiButton variant="outline" size="sm"
              type="button"
              disabled={sortedRows.length === 0}
              onClick={exportCsv}
              className="inline-flex min-h-11 items-center gap-2 rounded-[10px] border border-[#E5E7EB] bg-white px-3 text-[13px] font-medium text-[#111315] transition-colors hover:bg-[#F6F7F9] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#111315]"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              Export CSV
            </UiButton>
          )}

          {savedViewsStorageKey && savedViews.length === 0 && !savingView && (
            <UiButton variant="outline" size="sm"
              type="button"
              onClick={() => setSavingView(true)}
              className="inline-flex min-h-11 items-center gap-2 rounded-[10px] border border-dashed border-[#E5E7EB] bg-white px-3 text-[12px] font-medium text-[#525866] hover:border-[#111315] hover:text-[#111315] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#111315]"
            >
              Save view
            </UiButton>
          )}

          {(query || activeFacetCount > 0) && (
            <UiButton variant="outline" size="sm"
              type="button"
              onClick={clearAll}
            >
              Clear all
            </UiButton>
          )}
        </div>

        {/* Saved views */}
        {savedViewsStorageKey && (savedViews.length > 0 || savingView) && (
          <div className="flex flex-wrap items-center gap-2 text-[12px] text-[#525866]">
            <span className="font-medium text-[#111315]">Saved views:</span>
            {savedViews.map((view) => (
              <span
                key={view.id}
                className={`inline-flex min-h-11 items-center gap-2 rounded-[999px] border pl-3 pr-1 ${
                  activeViewId === view.id
                    ? 'border-[#111315] bg-[#111315] text-white'
                    : 'border-[#E5E7EB] bg-white text-[#111315]'
                }`}
              >
                <UiButton variant="plain" size="custom"
                  type="button"
                  onClick={() => applySavedView(view)}
                  className="min-h-11 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] focus-visible:ring-offset-1"
                >
                  {view.name}
                </UiButton>
                <UiButton variant="ghost" size="icon"
                  type="button"
                  onClick={() => deleteSavedView(view.id)}
                  aria-label={`Delete saved view ${view.name}`}
                  className="inline-flex h-11 w-11 items-center justify-center rounded-full opacity-70 hover:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                </UiButton>
              </span>
            ))}

            {savingView ? (
              <span className="inline-flex items-center gap-2">
                <Input
                  value={viewName}
                  onChange={(event) => setViewName(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') saveCurrentView();
                    if (event.key === 'Escape') setSavingView(false);
                  }}
                  aria-label="Saved view name"
                  placeholder="View name"
                  className="min-h-11 rounded-[8px] border border-[#E5E7EB] bg-white px-3 text-[12px] text-[#111315] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#111315]"
                />
                <UiButton variant="plain" size="custom"
                  type="button"
                  onClick={saveCurrentView}
                  className="min-h-11 rounded-[8px] bg-[#111315] px-3 text-[12px] font-medium text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#111315]"
                >
                  Save view
                </UiButton>
                <UiButton variant="plain" size="custom"
                  type="button"
                  onClick={() => setSavingView(false)}
                  className="min-h-11 rounded-[8px] px-3 text-[12px] text-[#525866] hover:text-[#111315] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#111315]"
                >
                  Cancel
                </UiButton>
              </span>
            ) : (
              <UiButton variant="plain" size="custom"
                type="button"
                onClick={() => setSavingView(true)}
                className="min-h-11 rounded-[8px] border border-dashed border-[#E5E7EB] px-3 text-[12px] font-medium text-[#525866] hover:border-[#111315] hover:text-[#111315] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#111315]"
              >
                Save view
              </UiButton>
            )}
          </div>
        )}
      </div>

      {/* Bulk action bar */}
      {selectable && bulkActions.length > 0 && selectedRows.length > 0 && (
        <div
          role="region"
          aria-label={`${caption}: bulk actions`}
          className="flex flex-wrap items-center gap-2 rounded-[12px] border border-[#E5E7EB] bg-[#F6F7F9] px-3 py-2"
        >
          <span className="text-[13px] font-medium text-[#111315]">
            {formatNumber(selectedRows.length)} selected
          </span>
          {bulkActions.map((action) => (
            <UiButton variant="outline" size="sm"
              key={action.id}
              type="button"
              disabled={busyActionId === action.id}
              onClick={() => runBulkAction(action)}
              className="inline-flex min-h-11 items-center gap-2 rounded-[10px] border border-[#E5E7EB] bg-white px-3 text-[13px] font-medium text-[#111315] transition-colors hover:bg-[#F2F4F7] disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#111315]"
            >
              {busyActionId === action.id ? 'Working…' : action.label}
            </UiButton>
          ))}
          <UiButton variant="outline" size="sm"
            type="button"
            onClick={() => setSelected(new Set())}
          >
            Clear selection
          </UiButton>
        </div>
      )}

      {/* Result count */}
      <p aria-live="polite" className="text-[13px] text-[#525866]">
        Showing {formatNumber(sortedRows.length === 0 ? 0 : (currentPage - 1) * pageSize + 1)}–
        {formatNumber(Math.min(currentPage * pageSize, sortedRows.length))} of{' '}
        {formatPlural(sortedRows.length, 'record')}
        {rows.length !== sortedRows.length ? ` (filtered from ${formatNumber(rows.length)})` : ''}.
      </p>

      {/* Table */}
      <div className="kapt-table max-h-[70dvh] overflow-auto rounded-xl focus-visible:ring-2" tabIndex={0} role="region" aria-label="Table results">
        <Table className="w-full border-collapse text-left">
          <caption className="sr-only">{caption}</caption>
          <TableHeader>
            <TableRow className="border-b border-[#E5E7EB] text-[12px] font-medium text-[#525866]">
              {selectable && (
                <TableHead scope="col" className="w-10 py-2 pr-2">
                  <input
                    type="checkbox"
                    checked={allFilteredSelected}
                    onChange={toggleSelectAll}
                    aria-label={`Select all filtered records in ${caption}`}
                    className="h-4 w-4 rounded border-[#E5E7EB] accent-[#111315] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#111315]"
                  />
                </TableHead>
              )}
              {detailColumns.map((column) => {
                const isSorted = sortKey === column.key;
                const alignRight = column.align === 'right';
                return (
                  <TableHead
                    key={column.key}
                    scope="col"
                    aria-sort={isSorted ? (sortDirection === 'asc' ? 'ascending' : 'descending') : undefined}
                    className={`py-2 ${alignRight ? 'px-3 text-right' : 'px-3 first:pl-0'} ${column.headerClassName ?? ''}`}
                  >
                    {column.sortValue ? (
                      <UiButton variant="plain" size="custom"
                        type="button"
                        onClick={() => toggleSort(column.key)}
                        className={`inline-flex min-h-11 items-center gap-2 rounded-[6px] px-1 text-[12px] font-medium hover:text-[#111315] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#111315] ${
                          alignRight ? 'flex-row-reverse' : ''
                        }`}
                      >
                        {column.header}
                        {isSorted ? (
                          sortDirection === 'asc' ? (
                            <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                          ) : (
                            <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                          )
                        ) : null}
                      </UiButton>
                    ) : (
                      column.header
                    )}
                  </TableHead>
                );
              })}
            </TableRow>
          </TableHeader>
          <TableBody className="divide-y divide-[#F2F4F7] text-[13px]">
            <AnimatePresence initial={false}>{pageRows.length === 0 ? (
              <TableRow key="empty">
                <TableCell
                  colSpan={detailColumns.length + (selectable ? 1 : 0)}
                  className="py-8 text-center text-[13px] text-[#525866]"
                >
                  {emptyMessage}
                </TableCell>
              </TableRow>
            ) : (
              pageRows.map((row) => {
                const key = rowKey(row);
                return (
                  <MovingRow as="TableRow" key={key}>
                    <TableRow className="h-[52px]">
                      {selectable && (
                        <TableCell className="py-3 pr-2">
                          <input
                            type="checkbox"
                            checked={selected.has(key)}
                            onChange={() => toggleRow(key)}
                            aria-label={`Select record ${key}`}
                            className="h-4 w-4 rounded border-[#E5E7EB] accent-[#111315] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#111315]"
                          />
                        </TableCell>
                      )}
                      {detailColumns.map((column) => (
                        <TableCell
                          key={column.key}
                          className={`py-3 ${column.align === 'right' ? 'px-3 text-right' : 'px-3 first:pl-0'} ${
                            column.cellClassName ?? ''
                          }`}
                        >
                          {column.render(row)}
                        </TableCell>
                      ))}
                    </TableRow>
                  </MovingRow>
                );
              })
            )}</AnimatePresence>
          </TableBody>
        </Table>
      </div>

      {/* Pagination */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-[12px] text-[#525866]">
        <label className="inline-flex items-center gap-2">
          Rows per page
          <select
            value={pageSize}
            onChange={(event) => {
              setPageSize(Number(event.target.value));
              setPage(1);
            }}
            aria-label={`${caption}: rows per page`}
            className="min-h-11 rounded-[8px] border border-[#E5E7EB] bg-white px-2 text-[12px] font-medium text-[#111315] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#111315]"
          >
            {pageSizeOptions.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
        </label>

        <Pagination aria-label={caption + " pages"} className="mx-0 w-auto flex-wrap items-center gap-2">
          <UiButton variant="outline" size="sm"
            type="button"
            disabled={currentPage <= 1}
            onClick={() => setPage((value) => Math.max(1, value - 1))}
          >
            Previous
          </UiButton>
          <span className="tabular-nums">
            Page {currentPage} of {totalPages}
          </span>
          <UiButton variant="outline" size="sm"
            type="button"
            disabled={currentPage >= totalPages}
            onClick={() => setPage((value) => Math.min(totalPages, value + 1))}
          >
            Next
          </UiButton>
        </Pagination>
      </div>
    </div>
  );

  if (renderDetail) {
    return (
      <>
        {tableContent}
        <Drawer
          open={detailRow !== null}
          onClose={() => setDetailRow(null)}
          title={detailRow ? `${caption}: record details` : 'Record details'}
          ariaLabel={`${caption}: record details`}
          widthClass="w-[min(94vw,520px)]"
        >
          {detailRow ? (
            <div className="h-full overflow-y-auto p-6">{renderDetail(detailRow)}</div>
          ) : null}
        </Drawer>
      </>
    );
  }

  return tableContent;
}
