import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { SearchBar } from '@/components/search/SearchBar';
import { AdvancedSearchBuilder } from '@/components/search/AdvancedSearchBuilder';
import { FilterPanel } from '@/components/search/FilterPanel';
import { SearchResults } from '@/components/search/SearchResults';
import { Pagination } from '@/components/shared/Pagination';
import { useFilterStore } from '@/stores/filterStore';
import { useSettingsStore } from '@/stores/settingsStore';
import { useEvents } from '@/hooks/useEvents';
import { useStats } from '@/hooks/useStats';
import { useUrlSync } from '@/hooks/useUrlSync';
import { Loader2, SlidersHorizontal, X, ArrowUpDown } from 'lucide-react';
import { searchExpenses } from '@/api/expenses';

export function SearchPage() {
  useUrlSync();
  const filters = useFilterStore();
  const { hideFutureEvents } = useSettingsStore();
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const { data: stats } = useStats();

  const today = new Date().toISOString().split('T')[0];
  const effectiveTo = hideFutureEvents
    ? (!filters.to_date || filters.to_date > today ? today : filters.to_date)
    : filters.to_date || undefined;

  // Build the combined query string for boolean search
  const combinedQ =
    filters.advancedMode && filters.extraConditions.length > 0
      ? [
          filters.q,
          ...filters.extraConditions
            .filter((c) => c.term.trim())
            .map((c) => `${c.operator} ${c.term.trim()}`),
        ]
          .filter(Boolean)
          .join(' ')
      : filters.q || undefined;

  // Events drive pagination at a fixed 50/page regardless of whether the
  // expense layer is on. The expense layer is purely additive content
  // beside the events on the current page (see expense fetch below).
  const expensesEnabled = filters.includeExpenses;

  const { data, isLoading, isError } = useEvents({
    q: combinedQ,
    from_date: filters.from_date || undefined,
    to_date: effectiveTo,
    source_ids: filters.source_ids.length ? filters.source_ids.join(',') : undefined,
    entity_names: filters.entity_names.length ? filters.entity_names.join('||') : undefined,
    location: filters.location || undefined,
    participants: filters.participants || undefined,
    cross_ref_status: filters.cross_ref_status || undefined,
    sort: filters.sort,
    page: filters.page,
    per_page: 50,
  });

  // Expense feed for the current events page. Scoped to the date range of
  // the events on this page so paginating the events also moves the
  // expense window forward/back — the user sees, for the days on this
  // page, what was happening AND what was being spent. Falls back to the
  // user's full filter range when the events page is empty.
  const expenseSort: 'date_asc' | 'date_desc' =
    filters.sort === 'date_asc' ? 'date_asc' : 'date_desc';
  const eventDateBounds = (() => {
    const dates = data?.data.map((e) => e.event_date).sort() ?? [];
    if (dates.length === 0) return null;
    return { min: dates[0], max: dates[dates.length - 1] };
  })();
  const expenseFromDate = eventDateBounds?.min ?? filters.from_date ?? undefined;
  const expenseToDate = eventDateBounds?.max ?? effectiveTo;

  const { data: expensesResp } = useQuery({
    queryKey: [
      'public-expenses-search',
      combinedQ,
      expenseFromDate,
      expenseToDate,
      filters.entity_names,
      expenseSort,
    ],
    queryFn: () =>
      searchExpenses({
        // Same text search as the events feed. The server matches against
        // category, vendor, notes, and mk_name_raw via ILIKE.
        q: combinedQ,
        from_date: expenseFromDate,
        to_date: expenseToDate,
        entity_names: filters.entity_names.length ? filters.entity_names : undefined,
        sort: expenseSort,
        page: 1,
        per_page: 500,
      }),
    enabled: expensesEnabled,
    staleTime: 60_000,
  });

  // Separate fetch for the FULL filter range — used purely to show "X total
  // expenses for this filter" alongside the page-window count, so the user
  // understands more expenses exist beyond this page. 1 row payload (cheap).
  const { data: expensesTotalResp } = useQuery({
    queryKey: [
      'public-expenses-total',
      combinedQ,
      filters.from_date,
      effectiveTo,
      filters.entity_names,
    ],
    queryFn: () =>
      searchExpenses({
        q: combinedQ,
        from_date: filters.from_date || undefined,
        to_date: effectiveTo,
        entity_names: filters.entity_names.length ? filters.entity_names : undefined,
        page: 1,
        per_page: 1,
      }),
    enabled: expensesEnabled,
    staleTime: 60_000,
  });

  return (
    <div>
      {/* ── Hero Section (לעם family contract) ── */}
      <section className="bg-gradient-to-b from-primary-800 to-primary-700 text-white py-12 sm:py-16 px-4">
        <div className="max-w-3xl mx-auto text-center">
          <h1 className="text-3xl sm:text-4xl lg:text-5xl font-bold text-white mb-2">
            יומן לעם
          </h1>
          <p className="text-primary-100 text-sm sm:text-base mb-8">
            חיפוש ביומני נבחרי ציבור וגורמים ממשלתיים
          </p>

          {filters.advancedMode ? (
            <AdvancedSearchBuilder />
          ) : (
            <>
              <SearchBar value={filters.q} onChange={filters.setQuery} variant="hero" />
              <div className="mt-3 mb-8">
                <button
                  type="button"
                  onClick={() => filters.setAdvancedMode(true)}
                  className="text-sm text-primary-100/80 hover:text-white transition-colors underline-offset-2 hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-primary-700 rounded"
                >
                  חיפוש מתקדם ▾
                </button>
              </div>
            </>
          )}

          {/* Stats — 3 columns, family contract.
              gap-4 on mobile (was gap-8) so 6-7 digit numbers fit at 390px;
              gap-12 from sm+ preserves the canonical look. */}
          {stats && (stats.total_events > 0 || stats.total_sources > 0) && (
            <div
              className="grid grid-cols-3 gap-4 sm:gap-12 max-w-2xl mx-auto"
              role="region"
              aria-label="סטטיסטיקות"
            >
              <StatBadge value={stats.total_organizations} label="ארגונים" />
              <StatBadge value={stats.total_sources} label="מקורות" />
              <StatBadge value={stats.total_events} label="אירועים" />
            </div>
          )}
        </div>
      </section>

      {/* ── Main Content ── */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 sm:py-6">
        {/* Mobile filter toggle */}
        <button
          onClick={() => setMobileFiltersOpen(!mobileFiltersOpen)}
          className="lg:hidden mb-3 flex items-center gap-2 text-sm text-primary-700 hover:text-primary-800 px-3 py-2 border border-primary-200 rounded-lg"
          aria-expanded={mobileFiltersOpen}
          aria-label="פתח סינון"
        >
          <SlidersHorizontal className="w-4 h-4" />
          סינון
          {(filters.from_date || filters.to_date || filters.source_ids.length > 0 || filters.location || filters.participants || filters.entity_names.length > 0 || filters.cross_ref_status) && (
            <span className="w-2 h-2 rounded-full bg-primary-600" />
          )}
        </button>

        {/* Mobile filters drawer */}
        {mobileFiltersOpen && (
          <div className="lg:hidden fixed inset-0 z-40 flex" role="dialog" aria-modal="true" aria-label="סינון">
            <div className="fixed inset-0 bg-black/30" aria-hidden="true" onClick={() => setMobileFiltersOpen(false)} />
            <div className="relative w-80 max-w-[85vw] bg-gray-50 mr-auto shadow-xl overflow-y-auto">
              <div className="flex items-center justify-between p-4 border-b border-gray-200 bg-white">
                <h3 className="text-sm font-semibold text-gray-700">סינון</h3>
                <button
                  onClick={() => setMobileFiltersOpen(false)}
                  className="p-1 rounded hover:bg-gray-100"
                  aria-label="סגור סינון"
                >
                  <X className="w-5 h-5 text-gray-500" />
                </button>
              </div>
              <div className="p-4">
                <FilterPanel />
              </div>
            </div>
          </div>
        )}

        <div className="mt-4 sm:mt-6 flex gap-6">
          {/* Desktop sidebar filters */}
          <aside
            className="w-64 shrink-0 hidden lg:block sticky self-start overflow-y-auto"
            style={{
              top: 'calc(var(--header-h, 4rem) + 1rem)',
              maxHeight: 'calc(100vh - var(--header-h, 4rem) - 2rem)',
            }}
          >
            <FilterPanel />
          </aside>

          {/* Results */}
          <div className="flex-1 min-w-0">
            {isLoading && (
              <div className="flex items-center justify-center py-12" role="status" aria-live="polite">
                <Loader2 className="w-6 h-6 animate-spin text-primary-600" />
                <span className="mr-2 text-gray-500">טוען...</span>
              </div>
            )}

            {isError && (
              <div className="text-center py-12 text-red-600" role="alert">
                שגיאה בטעינת הנתונים. נסו שוב.
              </div>
            )}

            {data && (
              <>
                {/* Sort toggle (the expense-layer toggle moved to the
                    diaries filter list in FilterPanel). */}
                {data.pagination.total > 0 && (
                  <div className="flex items-center justify-end mb-2">
                    <div className="flex items-center gap-1">
                      <ArrowUpDown className="w-3.5 h-3.5 text-gray-400" />
                      {(['relevance', 'date_desc', 'date_asc'] as const)
                        .filter((s) => s === 'relevance' ? !!combinedQ : true)
                        .map((s) => (
                        <button
                          key={s}
                          onClick={() => filters.setSort(s)}
                          className={`text-xs px-2 py-1 rounded transition-colors ${
                            filters.sort === s
                              ? 'bg-primary-100 text-primary-700 font-medium'
                              : 'text-gray-500 hover:bg-gray-100'
                          }`}
                        >
                          {s === 'relevance' ? 'רלוונטיות' : s === 'date_desc' ? 'חדש → ישן' : 'ישן → חדש'}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
                {/* When the layer is on, expenses are shown for the same
                    date range as the events on this page. If the filter
                    has more total expenses than this page covers, hint
                    the user that paginating events will move the window. */}
                {expensesEnabled && expensesTotalResp && expensesResp && expensesTotalResp.pagination.total > expensesResp.data.length && (
                  <div className="mb-3 px-3 py-2 text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded">
                    מוצגות {expensesResp.data.length.toLocaleString('he-IL')} הוצאות מתוך {expensesTotalResp.pagination.total.toLocaleString('he-IL')} בחתך החיפוש.
                    כדי לראות הוצאות בתאריכים אחרים, דפדף בעמודי האירועים.
                  </div>
                )}
                <SearchResults
                  events={data.data}
                  total={data.pagination.total}
                  expenses={expensesEnabled ? expensesResp?.data : undefined}
                  expensesTotal={expensesEnabled ? expensesTotalResp?.pagination.total : undefined}
                  sortDirection={filters.sort === 'date_asc' ? 'asc' : 'desc'}
                />
                <Pagination pagination={data.pagination} onPageChange={filters.setPage} />
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function StatBadge({ value, label }: { value: number; label: string }) {
  return (
    <div className="text-center min-w-0">
      {/* text-2xl on mobile (was -3xl in the family canonical) so 6-7 digit
          values like "325,339" fit on a 390-wide viewport across all three
          columns. Canonical text-4xl preserved from sm+. tabular-nums keeps
          digits monospaced for cleaner alignment between rows. */}
      <div className="text-2xl sm:text-4xl font-bold text-white tabular-nums">
        {value.toLocaleString('he-IL')}
      </div>
      <div className="text-primary-200 text-sm mt-1">{label}</div>
    </div>
  );
}
