import { FilterToolbar } from '@/components/FilterToolbar'
import { Switch } from '@/components/ui/switch'
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuCheckboxItem } from '@/components/ui/dropdown-menu'
import { Columns3, Rows3 } from 'lucide-react'
import { StatusSummary } from './StatusSummary'
import { AnimatePresence } from 'motion/react'
import { MovingRow } from '@/components/motion/MovingRow'
import { Button as UiButton } from '@/components/ui/button'
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/table'
import { Pagination } from '@/components/ui/pagination'
import { Input } from '@/components/ui/input';
import React, { useEffect, useMemo, useState } from 'react';
import { ChevronsUpDown, ChevronDown, ChevronUp, Download, FileJson, FileText, Filter, Search, Trash2 } from 'lucide-react';
import { notify, useConfirm, useToast } from './Feedback';
import { Drawer } from './Primitives';
import { formatNumber, formatPlural } from '../../utils/format';
import { exportViewAsCsv, exportViewAsJson, exportViewAsPdf, slugifyExportName, useExportSource, ViewExportPayload } from '../../utils/viewExport';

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
  searchValue?: (row: T) => string;
  render: (row: T, highlight: (text: string | undefined) => React.ReactNode) => React.ReactNode;
  detailAction?: boolean;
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
  columnKey: string;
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
  hidden?: string[];
  compact?: boolean;
}

const ALL_FACET_VALUE = '__all__';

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

// Keep the native table structure. Measure each mounted group so scrolling
// past wrapped text does not change the height of previously visited rows.
function RowGroup({children, columns, count, first, windowed}:{
  children:()=>React.ReactNode; columns:number; count:number; first:boolean; windowed:boolean
}) {
  const ref=React.useRef<HTMLTableSectionElement>(null)
  const height=React.useRef(count*56)
  const [visible,setVisible]=useState(first)
  useEffect(()=>{
    const element=ref.current
    if(!element || !windowed) return
    const observer=new IntersectionObserver(([entry])=>{
      if(entry.isIntersecting) setVisible(true)
      else if(!element.contains(document.activeElement)){
        if(element.querySelector('[data-row-key]')) height.current=element.offsetHeight
        setVisible(false)
      }
    },{root:element.closest('.kapt-table'),rootMargin:'640px 0px'})
    observer.observe(element)
    return ()=>observer.disconnect()
  },[windowed])
  const mounted=!windowed || visible
  return <TableBody ref={ref} role="rowgroup" className="divide-y divide-secondary text-sm">
    {mounted ? children() : <tr aria-hidden="true"><td colSpan={columns} style={{height:height.current}} /></tr>}
  </TableBody>
}

export function AdminDataTable<T>({
  id,
  caption,
  rows,
  rowKey,
  columns,
  searchPlaceholder = 'Search records…',
  facets = [],
  selectable = false,
  bulkActions = [],
  csv,
  json,
  savedViewsStorageKey,
  preset,
  defaultPageSize = 25,
  pageSizeOptions = [25, 50, 100],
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
  facets?: AdminTableFacet<T>[];
  selectable?: boolean;
  bulkActions?: AdminTableBulkAction<T>[];
  csv?: { filename: string; columns: AdminTableCsvColumn<T>[] };
  json?: boolean | { filename?: string; mapRow?: (row: T) => Record<string, unknown> };
  savedViewsStorageKey?: string;
  preset?: { name: string; facets: Record<string, string>; sortKey: string; direction?: 'asc' | 'desc' };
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
  const [compact, setCompact] = useState(false)
  const [hidden, setHidden] = useState<string[]>([])
  const optional = columns.slice(1).filter(column => column.key !== 'actions')
  const visible = useMemo(() => columns.filter(column => !hidden.includes(column.key)), [columns, hidden])
  const [query, setQuery] = useState('');
  const searchInput = React.useRef<HTMLInputElement>(null);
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
  const [detailKey, setDetailKey] = useState<string | null>(null);
  const detailRow = detailKey === null ? null : rows.find(row => rowKey(row) === detailKey) ?? null;
  useEffect(() => {
    if (!detailRow) setDetailKey(null)
  }, [detailRow])
  const confirm = useConfirm();
  const toast = useToast();

  useEffect(() => {
    if (!savedViewsStorageKey) return;
    setSavedViews(readSavedViews(savedViewsStorageKey));
  }, [savedViewsStorageKey]);

  function highlight(text: string | undefined) {
    const term = query.trim()
    if (!term || !text) return text
    const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    return text.split(new RegExp('(' + escaped + ')', 'gi')).map((part, i) =>
      i % 2 ? <mark key={i} className="bg-warning/25 text-inherit">{part}</mark> : part)
  }

  const filteredRows = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return rows.filter((row) => {
      if (needle && !visible.some(column => {
        const value = column.searchValue ? column.searchValue(row) : column.sortValue?.(row)
        return String(value ?? '').toLowerCase().includes(needle)
      })) return false;
      for (const facet of facets) {
        const value = facetValues[facet.key];
        if (value && value !== ALL_FACET_VALUE && !facet.match(row, value)) return false;
      }
      return true;
    });
  }, [rows, query, visible, facets, facetValues]);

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
  const [fullPage,setFullPage]=useState(false)
  const [wide,setWide]=useState(false)
  useEffect(()=>{
    const media=window.matchMedia('(min-width: 768px)')
    const refresh=()=>setWide(media.matches)
    refresh()
    media.addEventListener('change',refresh)
    return ()=>media.removeEventListener('change',refresh)
  },[])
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

  const hasFilters = query.trim() !== '' || activeFacetCount > 0;
  const canClearEmptyResults = rows.length > 0 && hasFilters && filteredRows.length === 0;

  const clearAndFocus = () => {
    clearAll();
    searchInput.current?.focus();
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
    setPageSize(pageSizeOptions.includes(view.pageSize) ? view.pageSize : defaultPageSize);
    setHidden(optional.filter(col => view.hidden?.includes(col.key)).map(col => col.key))
    setCompact(view.compact === true)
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
      pageSize, hidden, compact,
    };
    const next = [...savedViews.filter((candidate) => candidate.name !== name), view];
    setSavedViews(next);
    window.localStorage.setItem(savedViewsStorageKey, JSON.stringify(next));
    setActiveViewId(view.id);
    setViewName('');
    setSavingView(false);
  };

  const deleteSavedView = async (view: AdminSavedView) => {
    if (!savedViewsStorageKey) return;
    const result = await confirm({
      title: 'Delete saved view?',
      description: `Delete “${view.name}” and its saved table settings?`,
      confirmLabel: 'Delete view',
      cancelLabel: 'Keep view',
      tone: 'danger',
    });
    if (!result.confirmed) return;

    try {
      const next = readSavedViews(savedViewsStorageKey).filter((candidate) => candidate.id !== view.id);
      window.localStorage.setItem(savedViewsStorageKey, JSON.stringify(next));
      setSavedViews(next);
      setActiveViewId(current => current === view.id ? null : current);
      toast.success('Saved view deleted', { duration: 3000 });
      requestAnimationFrame(() => searchInput.current?.focus());
    } catch {
      notify.error('Could not delete the saved view. Try again.');
    }
  };

  const buildTableExportPayload = (): ViewExportPayload => {
    const activeFilters: string[] = [];
    if (query.trim()) activeFilters.push(`Search: "${query.trim()}"`);
    for (const facet of facets) {
      const value = facetValues[facet.key];
      if (value && value !== ALL_FACET_VALUE) {
        const optionLabel = facet.options.find((opt) => opt.value === value)?.label ?? value;
        activeFilters.push(`${facet.label}: ${optionLabel}`);
      }
    }
    const exportCols = csv?.columns.filter(field => visible.some(col => col.key === field.columnKey)) ?? visible
      .filter((col) => col.key !== '__actions' && col.key !== '__detail')
      .map((col) => ({
        header: col.header,
        value: (row: T) => (col.sortValue ? col.sortValue(row) : ''),
      }));

    const jsonConfig = typeof json === 'object' ? json : undefined;
    const baseFilename =
      csv?.filename.replace(/\.csv$/i, '') ||
      jsonConfig?.filename?.replace(/\.json$/i, '') ||
      slugifyExportName(caption);

    return {
      title: caption,
      subtitle:
        activeFilters.length > 0
          ? `${activeFilters.join(' · ')} (${formatPlural(sortedRows.length, 'matching record')})`
          : `${formatPlural(sortedRows.length, 'record')}`,
      filename: baseFilename,
      summary: [
        { label: 'Visible records', value: formatNumber(sortedRows.length) },
        { label: 'Total records', value: formatNumber(rows.length) },
      ],
      columns: exportCols.map((col) => col.header),
      rows: sortedRows.map((row) => exportCols.map((col) => col.value(row))),
      ...(json
        ? {
            jsonRecords: sortedRows.map((row) =>
              jsonConfig?.mapRow
                ? jsonConfig.mapRow(row)
                : Object.fromEntries(exportCols.map((col) => [col.header, col.value(row)]))
            ),
          }
        : {}),
    };
  };

  useExportSource(buildTableExportPayload, 3, Boolean(csv || json));

  const exportCsv = () => {
    if (!csv) return;
    exportViewAsCsv(buildTableExportPayload());
  };

  const exportJson = () => {
    if (!json) return;
    exportViewAsJson(buildTableExportPayload());
  };

  const exportPdf = () => {
    exportViewAsPdf(buildTableExportPayload());
  };

  const allColumns: AdminTableColumn<T>[] = renderActions
    ? [
        ...visible,
        {
          key: '__actions',
          header: actionsHeader,
          align: 'right',
          render: (row) => <div className="flex justify-end">{renderActions(row)}</div>,
        },
      ]
    : visible;

  const detailColumns: AdminTableColumn<T>[] = renderDetail
    ? [
        ...allColumns,
        {
          key: '__detail',
          header: 'Details',
          align: 'right',
          render: (row) => (
            <UiButton variant="outline" size="sm"
              type="button"
              data-open-detail="" onClick={() => setDetailKey(rowKey(row))}
            >
              View details
            </UiButton>
          ),
        },
      ]
    : allColumns;

  const statusFacet = facets.find(facet => facet.key === 'payment' || facet.key === 'status')
  const large=wide && pageRows.length>60 && typeof IntersectionObserver!=='undefined'
  const windowed=large && !fullPage
  const groupSize=windowed ? 10 : Math.max(1,pageRows.length)
  const tableRef=React.useRef<HTMLDivElement>(null)
  useEffect(()=>{ tableRef.current?.scrollTo(0,0) },[currentPage,pageSize,query,sortKey,sortDirection,facetValues])
  const tableContent = (
    <div className="space-y-4">
      {statusFacet && rows.length > 0 && (
        <StatusSummary total={rows.length} label={caption} selected={query || activeFacetCount > 1 ? ALL_FACET_VALUE :
          activeFacetCount === 0 ? '' : facetValues[statusFacet.key] ?? ALL_FACET_VALUE}
          onSelect={value => {
            clearAll()
            if (value) setFacetValues({[statusFacet.key]: value})
          }} counts={statusFacet.options.map(option => ({
          ...option, count: rows.filter(row => statusFacet.match(row, option.value)).length,
        }))} />
      )}
      {/* Toolbar */}
      <div className="flex flex-col gap-2">
        <FilterToolbar dense label="Filters & tools"
          active={facets.map(facet => facet.options.find(option => option.value === facetValues[facet.key])?.label)}
          primary={
            <div className="relative min-w-0 w-full">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-subtle"
                aria-hidden="true"
              />
              <Input
                ref={searchInput}
                type="search"
                value={query}
                onChange={(event) => {
                  setQuery(event.target.value);
                  setPage(1);
                  setActiveViewId(null);
                }}
                placeholder={searchPlaceholder}
                aria-label={`${caption}: search`}
                className="min-h-11 w-full rounded-lg border border-border bg-card pl-8 pr-3 text-sm text-foreground placeholder:text-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
            </div>
          }>
          {facets.map((facet) => (
            <div key={facet.key} className="relative inline-flex min-w-0 max-w-full items-center">
              <Filter
                className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-muted-foreground"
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
                className="min-h-11 max-w-full appearance-none rounded-lg border border-border bg-card pl-8 pr-8 text-sm font-medium text-foreground hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <option value={ALL_FACET_VALUE}>{facet.label}: All</option>
                {facet.options.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute right-2.5 h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
            </div>
          ))}

          {preset && (
            <select aria-label={caption + ': default views'} value={activeViewId === 'preset' || activeViewId === 'default' ? activeViewId : ''}
              className="min-h-11 max-w-full rounded-lg border border-border bg-card px-3 text-sm"
              onChange={event => {
                const custom = event.target.value === 'preset'
                applySavedView({
                  id: custom ? 'preset' : 'default', name: preset.name, query: '',
                  facets: custom ? preset.facets : {}, pageSize: defaultPageSize,
                  sortKey: custom ? preset.sortKey : defaultSortKey ?? null,
                  sortDirection: custom ? preset.direction ?? 'asc' : defaultSortDirection,
                })
              }}>
              <option value="" disabled>Default views</option>
              <option value="default">All records</option>
              <option value="preset">{preset.name}</option>
            </select>
          )}
          {optional.length > 0 && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <UiButton variant="outline" size="sm"><Columns3 aria-hidden="true" /> Columns</UiButton>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start" aria-label="Visible columns">
                {optional.map(column => (
                  <DropdownMenuCheckboxItem key={column.key} checked={!hidden.includes(column.key)}
                    onSelect={event => event.preventDefault()}
                    onCheckedChange={checked => {
                      setHidden(keys => checked ? keys.filter(key => key !== column.key) : [...keys, column.key])
                      if (!checked && sortKey === column.key) setSortKey(null)
                      setActiveViewId(null)
                      setPage(1)
                    }}>
                    {column.header}
                  </DropdownMenuCheckboxItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          )}

          <UiButton variant="outline" size="sm" aria-pressed={compact}
            onClick={() => { setCompact(value => !value); setActiveViewId(null) }}>
            <Rows3 aria-hidden="true" /> Compact
          </UiButton>
          {(csv || json) && (
            <>
              {csv && (
                <UiButton variant="outline" size="sm"
                  type="button"
                  disabled={sortedRows.length === 0}
                  onClick={exportCsv}
                  className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-border bg-card px-3 text-sm font-medium text-foreground transition-colors hover:bg-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  Export CSV
                </UiButton>
              )}
              {json && (
                <UiButton variant="outline" size="sm"
                  type="button"
                  disabled={sortedRows.length === 0}
                  onClick={exportJson}
                  className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-border bg-card px-3 text-sm font-medium text-foreground transition-colors hover:bg-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <FileJson className="h-3.5 w-3.5" aria-hidden="true" />
                  Export JSON
                </UiButton>
              )}
              <UiButton variant="outline" size="sm"
                type="button"
                disabled={sortedRows.length === 0}
                onClick={exportPdf}
                className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-border bg-card px-3 text-sm font-medium text-foreground transition-colors hover:bg-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                Export PDF
              </UiButton>
            </>
          )}

          {savedViewsStorageKey && savedViews.length === 0 && !savingView && (
            <UiButton variant="outline" size="sm"
              type="button"
              onClick={() => setSavingView(true)}
              className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-dashed border-border bg-card px-3 text-sm font-medium text-muted-foreground hover:border-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              Save view
            </UiButton>
          )}

        </FilterToolbar>
          {hasFilters && !canClearEmptyResults && (
            <UiButton variant="outline" size="sm"
              type="button"
              onClick={clearAndFocus}
            >
              Clear all
            </UiButton>
          )}


        {/* Saved views */}
        {savedViewsStorageKey && (savedViews.length > 0 || savingView) && (
          <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
            <span className="font-medium text-foreground">Saved views:</span>
            {savedViews.map((view) => (
              <span
                key={view.id}
                className={`inline-flex min-h-11 items-center gap-2 rounded-full border pl-3 pr-1 ${
                  activeViewId === view.id
                    ? 'border-primary bg-primary text-primary-foreground'
                    : 'border-border bg-card text-foreground'
                }`}
              >
                <UiButton variant="plain" size="custom"
                  type="button"
                  onClick={() => applySavedView(view)}
                  className="min-h-11 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1"
                >
                  {view.name}
                </UiButton>
                <UiButton variant="ghost" size="icon"
                  type="button"
                  onClick={() => void deleteSavedView(view)}
                  aria-label={`Delete saved view ${view.name}`}
                  className="inline-flex h-11 w-11 items-center justify-center rounded-full opacity-70 hover:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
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
                  className="min-h-11 rounded-md border border-border bg-card px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                />
                <UiButton variant="plain" size="custom"
                  type="button"
                  onClick={saveCurrentView}
                  className="min-h-11 rounded-full kapt-main-action px-3 text-sm font-medium text-primary-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  Save view
                </UiButton>
                <UiButton variant="plain" size="custom"
                  type="button"
                  onClick={() => setSavingView(false)}
                  className="min-h-11 rounded-md px-3 text-sm text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  Cancel
                </UiButton>
              </span>
            ) : (
              <UiButton variant="plain" size="custom"
                type="button"
                onClick={() => setSavingView(true)}
                className="min-h-11 rounded-md border border-dashed border-border px-3 text-sm font-medium text-muted-foreground hover:border-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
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
          className="flex flex-wrap items-center gap-2 rounded-lg border border-border bg-background px-3 py-2"
        >
          <span className="text-sm font-medium text-foreground">
            {formatNumber(selectedRows.length)} selected
          </span>
          {bulkActions.map((action) => (
            <UiButton variant="outline" size="sm"
              key={action.id}
              type="button"
              disabled={busyActionId === action.id}
              onClick={() => runBulkAction(action)}
              className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-border bg-card px-3 text-sm font-medium text-foreground transition-colors hover:bg-secondary disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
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
      <p aria-live="polite" className="text-sm text-muted-foreground">
        Showing {formatNumber(sortedRows.length === 0 ? 0 : (currentPage - 1) * pageSize + 1)}–
        {formatNumber(Math.min(currentPage * pageSize, sortedRows.length))} of{' '}
        {formatPlural(sortedRows.length, 'record')}
        {rows.length !== sortedRows.length ? ` (filtered from ${formatNumber(rows.length)})` : ''}.
      </p>

      {/* Table */}
      {large && <label className="inline-flex min-h-11 items-center gap-2 text-sm">
        <Switch size="sm" checked={fullPage} onCheckedChange={setFullPage} />
        Render all rows on this page
      </label>}
      <div ref={tableRef} onKeyDownCapture={event=>{
        if(windowed && event.key==='Tab') setFullPage(true)
      }} data-density={compact ? "compact" : "comfortable"} className="kapt-table max-h-[70dvh] overflow-auto rounded-xl focus-visible:ring-2" tabIndex={0} role="region" aria-label="Table results">
        <Table aria-rowcount={pageRows.length+1} role="table" className="w-full border-collapse text-left">
          <caption className="sr-only">{caption}</caption>
          <TableHeader role="rowgroup">
            <TableRow role="row" className="border-b border-border text-sm font-medium text-muted-foreground">
              {selectable && (
                <TableHead role="columnheader" scope="col" className="w-10 py-2 pr-2">
                  <input
                    type="checkbox"
                    checked={allFilteredSelected}
                    onChange={toggleSelectAll}
                    aria-label={`Select all filtered records in ${caption}`}
                    className="h-4 w-4 rounded border-border accent-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  />
                </TableHead>
              )}
              {detailColumns.map((column) => {
                const isSorted = sortKey === column.key;
                const alignRight = column.align === 'right';
                return (
                  <TableHead role="columnheader"
                    key={column.key}
                    scope="col"
                    aria-sort={isSorted ? (sortDirection === 'asc' ? 'ascending' : 'descending') : undefined}
                    className={`py-2 ${alignRight ? 'px-3 text-right' : 'px-3 first:pl-0'} ${column.headerClassName ?? ''}`}
                  >
                    {column.sortValue ? (
                      <UiButton variant="plain" size="custom"
                        type="button"
                        onClick={() => toggleSort(column.key)}
                        className={`inline-flex min-h-11 items-center gap-1 rounded-md text-[length:var(--ds-sizeHeader)] font-medium hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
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
                        ) : <ChevronsUpDown className="size-3.5 text-muted-foreground" aria-hidden="true" />}
                      </UiButton>
                    ) : (
                      column.header
                    )}
                  </TableHead>
                );
              })}
            </TableRow>
          </TableHeader>
          {Array.from({length:Math.max(1,Math.ceil(pageRows.length/groupSize))},(_,index)=>{
            const start=index*groupSize
            const group=pageRows.slice(start,start+groupSize)
            return <RowGroup key={index} first={!index} columns={detailColumns.length+Number(selectable)}
              count={group.length} windowed={windowed}>{()=> (
            <AnimatePresence initial={false}>{pageRows.length === 0 ? (
              <TableRow role="row" key="empty">
                <TableCell role="cell"
                  colSpan={detailColumns.length + (selectable ? 1 : 0)}
                  className="py-3 text-left text-sm text-muted-foreground"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p>{emptyMessage}</p>
                    {canClearEmptyResults && (
                      <UiButton variant="outline" size="sm" onClick={clearAndFocus}>
                        Clear filters
                      </UiButton>
                    )}
                  </div>
                </TableCell>
              </TableRow>
            ) : (
              group.map((row,offset) => {
                const key = rowKey(row);
                return (
                  <MovingRow as="TableRow" key={key}>
                    <TableRow role="row" data-row-key={key} aria-rowindex={start+offset+2} data-state={selected.has(key) ? "selected" : undefined}
                      className={renderDetail ? 'cursor-pointer' : undefined}
                      onClick={renderDetail ? event => {
                        const target = event.target as HTMLElement
                        // Portalled menu events bubble through React but are outside the row.
                        if (!event.currentTarget.contains(target) || target.closest('a,button,input,select,textarea,label,[role="button"],[contenteditable]') ||
                            window.getSelection()?.toString()) return
                        event.currentTarget.querySelector<HTMLElement>('[data-open-detail]')?.focus({preventScroll:true})
                        setDetailKey(key)
                      } : undefined}>
                      {selectable && (
                        <TableCell role="cell" className="py-3 pr-2">
                          <input
                            type="checkbox"
                            checked={selected.has(key)}
                            onChange={() => toggleRow(key)}
                            aria-label={`Select record ${key}`}
                            className="h-4 w-4 rounded border-border accent-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                          />
                        </TableCell>
                      )}
                      {detailColumns.map((column) => (
                        <TableCell role="cell"
                          key={column.key}
                          data-field={column.key === "__detail" ? undefined : column.header}
                          className={`py-3 ${column.align === 'right' ? 'px-3 text-right' : 'px-3 first:pl-0'} ${
                            column.cellClassName ?? ''
                          }`}
                        >
                          {column.render(row, highlight)}
                        </TableCell>
                      ))}
                    </TableRow>
                  </MovingRow>
                );
              })
            )}</AnimatePresence>
            )}</RowGroup>
          })}
        </Table>
      </div>

      {/* Pagination */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-muted-foreground">
        <label className="inline-flex items-center gap-2">
          Rows per page
          <select
            value={pageSize}
            onChange={(event) => {
              setActiveViewId(null);
              setPageSize(Number(event.target.value));
              setPage(1);
            }}
            aria-label={`${caption}: rows per page`}
            className="min-h-11 rounded-md border border-border bg-card px-2 text-sm font-medium text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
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
          onClose={() => setDetailKey(null)}
          title={detailRow ? `${caption}: record details` : 'Record details'}
          ariaLabel={`${caption}: record details`}
          widthClass="w-[min(94vw,520px)]"
        >
          {detailRow ? (
            <div key={detailKey} className="space-y-4 p-4 sm:p-6">
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm text-muted-foreground">{caption}</p>
                <UiButton size="sm" variant="secondary" onClick={() => setDetailKey(null)}>Close</UiButton>
              </div>
              {columns.filter(column => column.detailAction).map(column => (
                <section key={column.key} aria-label={column.header} className="space-y-2 border-t border-border pt-4">
                  <h3 className="text-sm font-medium">{column.header}</h3>
                  {column.render(detailRow, text => text)}
                </section>
              ))}
              {renderDetail(detailRow)}
            </div>
          ) : null}
        </Drawer>
      </>
    );
  }

  return tableContent;
}
