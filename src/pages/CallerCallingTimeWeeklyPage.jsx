import { useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Clock, Calendar, PhoneCall, TrendingUp, Users } from 'lucide-react';
import { usersApi } from '../api/endpoints';
import { qk } from '../api/queryKeys';
import { Pagination } from '../components/DataTable';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  Input,
  LoadingBlock,
  PageHeader,
  Select,
} from '../components/ui';
import { useTableState } from '../hooks/useTableState';
import { fmtDateTime } from '../lib/format';

const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;

const toIstDateKey = (value = new Date()) => {
  const ist = new Date(value.getTime() + IST_OFFSET_MS);
  return ist.toISOString().slice(0, 10);
};

const toMonthValue = (value = new Date()) => {
  const ist = new Date(value.getTime() + IST_OFFSET_MS);
  return `${ist.getUTCFullYear()}-${String(ist.getUTCMonth() + 1).padStart(2, '0')}`;
};

const shiftMonthKey = (monthKey, delta) => {
  const match = String(monthKey || '').match(/^(\d{4})-(\d{2})$/);
  if (!match) return null;
  const y = Number(match[1]);
  const m = Number(match[2]) - 1 + delta;
  const d = new Date(Date.UTC(y, m, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
};

function listWeeksForMonthLocal(month) {
  const match = String(month || '').match(/^(\d{4})-(\d{2})$/);
  if (!match) return [];
  const year = Number(match[1]);
  const monthIndex = Number(match[2]) - 1;
  const monthStart = new Date(Date.UTC(year, monthIndex, 1, 0, 0, 0, 0) - IST_OFFSET_MS);
  const monthEnd = new Date(Date.UTC(year, monthIndex + 1, 0, 23, 59, 59, 999) - IST_OFFSET_MS);

  const startOfMondayIst = (value) => {
    const ist = new Date(value.getTime() + IST_OFFSET_MS);
    const y = ist.getUTCFullYear();
    const m = ist.getUTCMonth();
    const d = ist.getUTCDate();
    const dow = ist.getUTCDay();
    const offset = dow === 0 ? -6 : 1 - dow;
    return new Date(Date.UTC(y, m, d + offset, 0, 0, 0, 0) - IST_OFFSET_MS);
  };

  let cursor = startOfMondayIst(monthStart);
  const weeks = [];
  while (cursor.getTime() <= monthEnd.getTime()) {
    const weekStart = new Date(cursor.getTime());
    const weekEnd = new Date(weekStart.getTime() + 7 * 86_400_000 - 1);
    if (weekEnd.getTime() >= monthStart.getTime()) {
      const startKey = toIstDateKey(weekStart);
      const endKey = toIstDateKey(weekEnd);
      weeks.push({
        week: weeks.length + 1,
        weekStart: startKey,
        weekEnd: endKey,
        label: `Week ${weeks.length + 1} (${startKey} → ${endKey})`,
      });
    }
    cursor = new Date(weekStart.getTime() + 7 * 86_400_000);
  }
  return weeks;
}

function currentWeekNumberForMonth(month) {
  const weeks = listWeeksForMonthLocal(month);
  if (!weeks.length) return 1;
  const now = new Date();
  const ist = new Date(now.getTime() + IST_OFFSET_MS);
  const y = ist.getUTCFullYear();
  const m = ist.getUTCMonth();
  const d = ist.getUTCDate();
  const dow = ist.getUTCDay();
  const offset = dow === 0 ? -6 : 1 - dow;
  const monday = new Date(Date.UTC(y, m, d + offset, 0, 0, 0, 0) - IST_OFFSET_MS);
  const key = toIstDateKey(monday);
  return weeks.find((w) => w.weekStart === key)?.week || weeks[weeks.length - 1].week;
}

function MetricCard({ icon: Icon, label, value, sub, tone = 'brand' }) {
  const tones = {
    brand: 'bg-brand-50 text-brand-600',
    emerald: 'bg-emerald-50 text-emerald-600',
    amber: 'bg-amber-50 text-amber-600',
    sky: 'bg-sky-50 text-sky-600',
  };

  return (
    <div className="flex items-start gap-3.5 rounded-xl border border-ink-200 bg-white p-4 shadow-sm">
      <span className={`flex size-9 shrink-0 items-center justify-center rounded-lg ${tones[tone] || tones.brand}`}>
        <Icon className="size-5" />
      </span>
      <div className="min-w-0">
        <p className="text-xs font-medium text-ink-500">{label}</p>
        <p className="mt-0.5 truncate text-xl font-semibold tabular text-ink-900">{value}</p>
        {sub && <p className="mt-0.5 truncate text-xs text-ink-500">{sub}</p>}
      </div>
    </div>
  );
}

export function CallerCallingTimeWeeklyPage() {
  const currentMonth = toMonthValue();
  const previousMonth = shiftMonthKey(currentMonth, -1);
  const initialWeek = String(currentWeekNumberForMonth(currentMonth));

  const table = useTableState(
    {
      month: currentMonth,
      week: initialWeek,
      search: '',
      sortBy: 'totalSeconds',
      sortOrder: 'desc',
    },
    { limit: 20 },
  );

  const { data: optionsData } = useQuery({
    queryKey: qk.callerCallingTimeWeeklyOptions,
    queryFn: () => usersApi.callerCallingTimeWeeklyOptions(),
    staleTime: 60_000,
  });

  const allowedMonths = useMemo(() => {
    if (optionsData?.allowedMonths?.length) return optionsData.allowedMonths;
    return [
      { month: currentMonth, label: 'Current month', isCurrent: true, weeks: listWeeksForMonthLocal(currentMonth) },
      previousMonth
        ? {
            month: previousMonth,
            label: 'Previous month',
            isCurrent: false,
            weeks: listWeeksForMonthLocal(previousMonth),
          }
        : null,
    ].filter(Boolean);
  }, [optionsData, currentMonth, previousMonth]);

  const weeksForMonth = useMemo(() => {
    const fromOptions = allowedMonths.find((m) => m.month === table.filters.month)?.weeks;
    if (fromOptions?.length) return fromOptions;
    return listWeeksForMonthLocal(table.filters.month);
  }, [allowedMonths, table.filters.month]);

  useEffect(() => {
    if (!weeksForMonth.length) return;
    const current = Number(table.filters.week);
    if (!weeksForMonth.some((w) => w.week === current)) {
      table.setFilter('week', String(weeksForMonth[weeksForMonth.length - 1].week));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- clamp week when month weeks change
  }, [table.filters.month, weeksForMonth]);

  const queryParams = {
    page: table.page,
    limit: table.pageSize,
    month: table.filters.month,
    week: table.filters.week,
    search: table.filters.search || undefined,
    sortBy: table.filters.sortBy,
    sortOrder: table.filters.sortOrder,
  };

  const { data, isLoading, error, refetch, isFetching } = useQuery({
    queryKey: qk.callerCallingTimeWeekly(queryParams),
    queryFn: () => usersApi.callerCallingTimeWeekly(queryParams),
  });

  const summary = data?.summary;
  const rows = data?.data || [];
  const pagination = data?.pagination;
  const weekOptions = summary?.weeksInMonth?.length ? summary.weeksInMonth : weeksForMonth;
  const selectedWeek = weekOptions.find((w) => String(w.week) === String(table.filters.week));

  return (
    <div className="space-y-6">
      <PageHeader
        title="Caller calling time (weekly)"
        description="Callers with at least 1 minute of calling time in a Mon–Sun IST week. Current and previous month only."
        actions={
          <Button variant="secondary" onClick={() => refetch()} loading={isFetching}>
            Refresh data
          </Button>
        }
      />

      <Card className="space-y-4 p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-ink-500">
            <Calendar className="size-3.5" />
            Week filter
          </div>
          <div className="text-xs text-ink-500">
            Selected:{' '}
            <span className="font-semibold text-ink-800">
              {selectedWeek?.label ||
                (summary?.weekStart && summary?.weekEnd
                  ? `${summary.weekStart} → ${summary.weekEnd}`
                  : '—')}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 border-t border-ink-100 pt-2 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label className="mb-1 block text-xs font-medium text-ink-600">Month</label>
            <Select
              value={table.filters.month}
              onChange={(e) => {
                const nextMonth = e.target.value;
                const nextWeeks =
                  allowedMonths.find((m) => m.month === nextMonth)?.weeks ||
                  listWeeksForMonthLocal(nextMonth);
                const nextWeek =
                  nextWeeks.find((w) => w.week === currentWeekNumberForMonth(nextMonth))?.week ||
                  nextWeeks[nextWeeks.length - 1]?.week ||
                  1;
                table.setManyFilters({ month: nextMonth, week: String(nextWeek) });
              }}
            >
              {allowedMonths.map((m) => (
                <option key={m.month} value={m.month}>
                  {m.label} ({m.month})
                </option>
              ))}
            </Select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-ink-600">Week (Mon–Sun)</label>
            <Select
              value={String(table.filters.week)}
              onChange={(e) => table.setFilter('week', e.target.value)}
            >
              {weekOptions.map((w) => (
                <option key={w.week} value={String(w.week)}>
                  {w.label}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-ink-600">Search caller</label>
            <Input
              placeholder="Name, mobile, or public ID…"
              value={table.filters.search}
              onChange={(e) => table.setFilter('search', e.target.value)}
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-ink-600">Sort by</label>
            <Select
              value={table.filters.sortBy}
              onChange={(e) => table.setFilter('sortBy', e.target.value)}
            >
              <option value="totalSeconds">Total time</option>
              <option value="callCount">Call count</option>
              <option value="name">Name</option>
              <option value="lastCallAt">Last call</option>
            </Select>
          </div>
        </div>
      </Card>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <MetricCard
          label="Total platform calling time"
          value={summary ? summary.totalCallingFormatted : '—'}
          sub={`${summary ? summary.totalCallingHms : '00:00:00'} this week`}
          icon={Clock}
          tone="brand"
        />
        <MetricCard
          label="Callers (≥1 min)"
          value={summary ? summary.totalCallers : '—'}
          sub="Shown in this list"
          icon={Users}
          tone="emerald"
        />
        <MetricCard
          label="Average per caller"
          value={summary ? summary.averageCallingFormatted : '—'}
          sub="Among callers with ≥1 min"
          icon={TrendingUp}
          tone="sky"
        />
        <MetricCard
          label="Total minutes"
          value={summary ? summary.totalCallingMinutes : '—'}
          sub="Billable overlap"
          icon={PhoneCall}
          tone="amber"
        />
      </div>

      <Card>
        {isLoading && <LoadingBlock label="Calculating caller calling time…" />}
        {error && <ErrorState error={error} />}

        {!isLoading && !error && rows.length === 0 && (
          <EmptyState
            icon={Clock}
            title="No callers with ≥1 minute"
            description="No callers met the 1-minute minimum for the selected week."
          />
        )}

        {!isLoading && !error && rows.length > 0 && (
          <>
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-ink-200 text-left text-sm">
                <thead className="bg-ink-50 text-xs font-semibold text-ink-600">
                  <tr>
                    <th className="px-4 py-3.5">Caller</th>
                    <th className="px-4 py-3.5">Mobile</th>
                    <th className="px-4 py-3.5">Status</th>
                    <th className="px-4 py-3.5">Total calling time</th>
                    <th className="px-4 py-3.5">Minutes</th>
                    <th className="px-4 py-3.5">Calls</th>
                    <th className="px-4 py-3.5">Last call</th>
                    <th className="px-4 py-3.5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-ink-100 bg-white">
                  {rows.map((row) => (
                    <tr key={row.callerId} className="transition hover:bg-ink-50/60">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <div className="relative size-9 shrink-0">
                            {row.photoUrl ? (
                              <img
                                src={row.photoUrl}
                                alt=""
                                className="size-9 rounded-full object-cover ring-1 ring-ink-200"
                              />
                            ) : (
                              <div className="flex size-9 items-center justify-center rounded-full bg-brand-100 text-xs font-semibold text-brand-700">
                                {(row.displayName || row.name || '?').slice(0, 2).toUpperCase()}
                              </div>
                            )}
                            {row.hasOngoingCall && (
                              <span className="absolute bottom-0 right-0 size-2.5 animate-pulse rounded-full border-2 border-white bg-emerald-500" />
                            )}
                          </div>
                          <div>
                            <p className="font-semibold text-ink-900">{row.displayName || row.name}</p>
                            {row.publicId && (
                              <p className="text-xs text-ink-400">{row.publicId}</p>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-ink-600">
                        {row.mobile || '—'}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-1.5">
                          <Badge tone={row.status === 'ACTIVE' ? 'success' : 'neutral'}>
                            {row.status || '—'}
                          </Badge>
                          {row.hasOngoingCall && <Badge tone="warning">In call</Badge>}
                          {row.isListener && <Badge tone="info">Listener</Badge>}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-col">
                          <span className="font-semibold text-brand-700">{row.totalFormatted}</span>
                          <span className="text-[11px] text-ink-400">{row.totalHms}</span>
                        </div>
                      </td>
                      <td className="px-4 py-3 font-medium text-ink-800">{row.totalMinutes}</td>
                      <td className="px-4 py-3 text-ink-700">{row.callCount}</td>
                      <td className="px-4 py-3 text-xs text-ink-500">
                        {row.lastCallAt ? fmtDateTime(row.lastCallAt) : '—'}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <Link
                          to={`/users/${row.callerId}`}
                          className="inline-flex items-center gap-1 rounded-lg border border-ink-200 bg-white px-3 py-1.5 text-xs font-medium text-ink-700 shadow-sm hover:bg-ink-50"
                        >
                          View
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {pagination && pagination.totalPages > 1 && (
              <div className="border-t border-ink-100 p-3">
                <Pagination
                  page={pagination.page}
                  limit={pagination.limit}
                  total={pagination.total}
                  totalPages={pagination.totalPages}
                  onPageChange={table.setPage}
                  onLimitChange={table.changeLimit}
                />
              </div>
            )}
          </>
        )}
      </Card>
    </div>
  );
}

export default CallerCallingTimeWeeklyPage;
