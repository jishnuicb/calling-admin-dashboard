import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Clock, Gift, Play, Users } from 'lucide-react';
import { bonusesApi, dailyHourBonusApi } from '../api/endpoints';
import { qk } from '../api/queryKeys';
import { useApiMutation } from '../hooks/useApiMutation';
import { useAuth } from '../auth/AuthContext';
import { P } from '../auth/permissions';
import { Pagination } from '../components/DataTable';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  Field,
  Input,
  LoadingBlock,
  PageHeader,
  Select,
  Toggle,
} from '../components/ui';
import { useTableState } from '../hooks/useTableState';
import { fmtNumber } from '../lib/format';

const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;

const toIstDateKey = (value = new Date()) => {
  const ist = new Date(value.getTime() + IST_OFFSET_MS);
  return ist.toISOString().slice(0, 10);
};

function Metric({ label, value, sub }) {
  return (
    <div className="rounded-xl border border-ink-200 bg-white p-4 shadow-sm">
      <p className="text-xs font-medium text-ink-500">{label}</p>
      <p className="mt-1 text-xl font-semibold tabular text-ink-900">{value}</p>
      {sub && <p className="mt-0.5 text-xs text-ink-500">{sub}</p>}
    </div>
  );
}

function SettingsPanel() {
  const { can } = useAuth();
  const writable = can(P.BONUSES_WRITE);
  const queryClient = useQueryClient();

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: qk.dailyHourBonusSettings,
    queryFn: () => dailyHourBonusApi.settings(),
  });

  const [enabled, setEnabled] = useState(false);
  const [intervalHours, setIntervalHours] = useState(2);
  const [amountDraft, setAmountDraft] = useState({});

  useEffect(() => {
    if (!data) return;
    setEnabled(Boolean(data.enabled));
    setIntervalHours(data.intervalHours || 2);
    const next = {};
    for (const t of data.tiers || []) next[String(t.hours)] = t.rewardInr ?? 0;
    setAmountDraft(next);
  }, [data]);

  const previewTiers = useMemo(() => {
    const interval = Math.max(1, Math.min(12, Number(intervalHours) || 2));
    const tiers = [];
    for (let h = interval; h <= 24; h += interval) {
      tiers.push({ hours: h, rewardInr: Number(amountDraft[String(h)] || 0) });
    }
    return tiers;
  }, [intervalHours, amountDraft]);

  const saveMutation = useApiMutation({
    mutationFn: (body) => dailyHourBonusApi.updateSettings(body),
    successMessage: 'Daily hour bonus settings saved',
    onSuccess: () => queryClient.invalidateQueries({ queryKey: qk.dailyHourBonusSettings }),
  });

  const runMutation = useApiMutation({
    mutationFn: (body) => dailyHourBonusApi.run(body),
    successMessage: 'Daily hour bonus run finished',
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['daily-hour-bonus'] });
    },
  });

  if (isLoading) return <LoadingBlock label="Loading daily hour bonus settings…" />;
  if (error) return <ErrorState error={error} />;

  return (
    <div className="space-y-4">
      <Card className="space-y-4 p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-semibold text-ink-900">Daily section</h3>
            <p className="text-xs text-ink-500">
              IST day 12:00 AM → 11:59 PM. Highest tier replaces lower same-day amount (not stacked).
            </p>
          </div>
          <Toggle
            checked={enabled}
            disabled={!writable || saveMutation.isPending}
            onChange={(next) => setEnabled(Boolean(next))}
            label={enabled ? 'Enabled' : 'Disabled'}
          />
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <Field label="Interval (hours)">
            <Select
              value={String(intervalHours)}
              disabled={!writable}
              onChange={(e) => setIntervalHours(Number(e.target.value))}
            >
              {[1, 2, 3, 4, 6, 8, 12].map((n) => (
                <option key={n} value={n}>
                  Every {n} hour{n > 1 ? 's' : ''} → {n}…24
                </option>
              ))}
            </Select>
          </Field>
          <div className="flex items-end gap-2 sm:col-span-2">
            {writable && (
              <>
                <Button
                  loading={saveMutation.isPending}
                  onClick={() =>
                    saveMutation.mutate({
                      enabled,
                      intervalHours: Number(intervalHours),
                      amounts: previewTiers.map((t) => ({
                        hours: t.hours,
                        rewardInr: Number(t.rewardInr) || 0,
                      })),
                    })
                  }
                >
                  Save settings
                </Button>
                <Button variant="secondary" onClick={() => refetch()}>
                  Reset
                </Button>
              </>
            )}
          </div>
        </div>
      </Card>

      <Card className="overflow-hidden">
        <div className="border-b border-ink-100 px-4 py-3">
          <h3 className="text-sm font-semibold text-ink-900">Ladder amounts (INR)</h3>
          <p className="text-xs text-ink-500">
            Example: interval 2 → 2h ₹100, 4h ₹200 … 24h ₹2400. Hitting 4h replaces the 2h amount.
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-ink-200 text-sm">
            <thead className="bg-ink-50 text-xs font-semibold text-ink-600">
              <tr>
                <th className="px-4 py-2.5 text-left">Hours</th>
                <th className="px-4 py-2.5 text-left">Bonus (INR)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-ink-100 bg-white">
              {previewTiers.map((t) => (
                <tr key={t.hours}>
                  <td className="px-4 py-2 font-medium text-ink-800">{t.hours} hours</td>
                  <td className="px-4 py-2">
                    <Input
                      type="number"
                      min={0}
                      disabled={!writable}
                      value={amountDraft[String(t.hours)] ?? 0}
                      onChange={(e) =>
                        setAmountDraft((prev) => ({
                          ...prev,
                          [String(t.hours)]: e.target.value,
                        }))
                      }
                      className="max-w-[10rem]"
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {writable && (
        <Card className="flex flex-wrap items-center justify-between gap-3 p-4">
          <div>
            <p className="text-sm font-semibold text-ink-900">Run / backfill a day</p>
            <p className="text-xs text-ink-500">
              Credits or upgrades PENDING earnings for the selected IST day. Live upgrades also run
              after each completed call.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Input
              type="date"
              max={toIstDateKey()}
              id="daily-hour-run-day"
              defaultValue={toIstDateKey()}
              className="w-auto"
            />
            <Button
              variant="secondary"
              loading={runMutation.isPending}
              onClick={() => {
                const el = document.getElementById('daily-hour-run-day');
                runMutation.mutate({ day: el?.value || toIstDateKey(), dryRun: true });
              }}
            >
              Dry run
            </Button>
            <Button
              loading={runMutation.isPending}
              onClick={() => {
                const el = document.getElementById('daily-hour-run-day');
                runMutation.mutate({ day: el?.value || toIstDateKey(), dryRun: false });
              }}
            >
              <Play className="size-3.5" />
              Run day
            </Button>
          </div>
        </Card>
      )}
    </div>
  );
}

function DailyReportPanel() {
  const today = toIstDateKey();
  const table = useTableState(
    { day: today, search: '', status: 'all' },
    { limit: 50 },
  );

  const params = {
    page: table.page,
    limit: table.pageSize,
    day: table.filters.day || today,
    search: table.filters.search || undefined,
    status: table.filters.status === 'all' ? undefined : table.filters.status,
  };

  const { data, isLoading, error, refetch, isFetching } = useQuery({
    queryKey: qk.dailyHourBonusDaily(params),
    queryFn: () => dailyHourBonusApi.reportDaily(params),
  });

  const summary = data?.summary;
  const rows = data?.data || [];
  const meta = data?.meta;

  return (
    <div className="space-y-4">
      <Card className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-2 lg:grid-cols-4">
        <Field label="Day (IST)">
          <Input
            type="date"
            max={today}
            value={table.filters.day}
            onChange={(e) => table.setFilter('day', e.target.value || today)}
          />
        </Field>
        <Field label="Status">
          <Select
            value={table.filters.status}
            onChange={(e) => table.setFilter('status', e.target.value)}
          >
            <option value="all">All with activity</option>
            <option value="completed">Completed (≥ first tier)</option>
            <option value="missed">Missed (below first tier)</option>
          </Select>
        </Field>
        <Field label="Search">
          <Input
            placeholder="Name, mobile, public ID…"
            value={table.filters.search}
            onChange={(e) => table.setFilter('search', e.target.value)}
          />
        </Field>
        <div className="flex items-end gap-2">
          <Button variant="secondary" className="w-full" onClick={() => table.setFilter('day', today)}>
            Today
          </Button>
          <Button variant="secondary" onClick={() => refetch()} loading={isFetching}>
            Refresh
          </Button>
        </div>
      </Card>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Metric label="Completed" value={summary ? summary.completed : '—'} sub="Reached a paid tier" />
        <Metric label="Missed" value={summary ? summary.missed : '—'} sub="Activity below first tier" />
        <Metric
          label="Projected INR"
          value={summary ? `₹${fmtNumber(summary.totalInr)}` : '—'}
          sub="Highest tier per listener"
        />
        <Metric
          label="Interval"
          value={summary ? `${summary.intervalHours}h` : '—'}
          sub={summary?.enabled ? 'Section enabled' : 'Section disabled'}
        />
      </div>

      <Card>
        {isLoading && <LoadingBlock label="Loading daily report…" />}
        {error && <ErrorState error={error} />}
        {!isLoading && !error && rows.length === 0 && (
          <EmptyState
            icon={Users}
            title="No listener activity"
            description="No talk-time found for this IST day."
          />
        )}
        {!isLoading && !error && rows.length > 0 && (
          <>
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-ink-200 text-left text-sm">
                <thead className="bg-ink-50 text-xs font-semibold text-ink-600">
                  <tr>
                    <th className="px-4 py-3">Listener</th>
                    <th className="px-4 py-3">Talk time</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Tier</th>
                    <th className="px-4 py-3">Bonus</th>
                    <th className="px-4 py-3 text-right">Profile</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-ink-100 bg-white">
                  {rows.map((row) => (
                    <tr key={row.listenerId} className="hover:bg-ink-50/60">
                      <td className="px-4 py-3">
                        <p className="font-semibold text-ink-900">{row.displayName || row.name}</p>
                        <p className="text-xs text-ink-400">{row.mobile || row.publicId || '—'}</p>
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-medium text-ink-800">{row.qualifyingFormatted}</p>
                        <p className="text-xs text-ink-400">{row.qualifyingHours}h</p>
                      </td>
                      <td className="px-4 py-3">
                        <Badge tone={row.status === 'completed' ? 'success' : 'warning'}>
                          {row.status}
                        </Badge>
                        {row.credited && (
                          <span className="ml-1.5 text-[11px] text-ink-400">credited</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-ink-700">
                        {row.tierHours ? `${row.tierHours}h` : '—'}
                      </td>
                      <td className="px-4 py-3 font-semibold text-brand-700">
                        {row.amountInr ? `₹${fmtNumber(row.amountInr)}` : '—'}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <Link
                          to={`/users/${row.listenerId}`}
                          className="text-xs font-medium text-brand-700 hover:underline"
                        >
                          View
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {meta && meta.totalPages > 1 && (
              <div className="border-t border-ink-100 p-3">
                <Pagination
                  page={meta.page}
                  limit={meta.limit}
                  total={meta.total}
                  totalPages={meta.totalPages}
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

function WeeklyReportPanel() {
  const { data: options } = useQuery({
    queryKey: qk.dailyHourBonusWeeklyOptions,
    queryFn: () => dailyHourBonusApi.weeklyOptions(),
    staleTime: 60_000,
  });

  const currentMonth = options?.allowedMonths?.find((m) => m.isCurrent)?.month;
  const initialMonth = currentMonth || toIstDateKey().slice(0, 7);
  const initialWeeks =
    options?.allowedMonths?.find((m) => m.month === initialMonth)?.weeks || [];
  const initialWeek = String(initialWeeks[initialWeeks.length - 1]?.week || 1);

  const table = useTableState(
    {
      month: initialMonth,
      week: initialWeek,
      search: '',
      status: 'all',
    },
    { limit: 50 },
  );

  useEffect(() => {
    if (!options?.allowedMonths?.length) return;
    if (!table.filters.month) {
      table.setManyFilters({ month: initialMonth, week: initialWeek });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [options]);

  const months = options?.allowedMonths || [];
  const weeks =
    months.find((m) => m.month === table.filters.month)?.weeks ||
    initialWeeks;

  useEffect(() => {
    if (!weeks.length) return;
    if (!weeks.some((w) => String(w.week) === String(table.filters.week))) {
      table.setFilter('week', String(weeks[weeks.length - 1].week));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [table.filters.month, weeks]);

  const params = {
    page: table.page,
    limit: table.pageSize,
    month: table.filters.month,
    week: table.filters.week,
    search: table.filters.search || undefined,
    status: table.filters.status === 'all' ? undefined : table.filters.status,
  };

  const { data, isLoading, error, refetch, isFetching } = useQuery({
    queryKey: qk.dailyHourBonusWeekly(params),
    queryFn: () => dailyHourBonusApi.reportWeekly(params),
    enabled: Boolean(table.filters.month && table.filters.week),
  });

  const summary = data?.summary;
  const rows = data?.data || [];
  const meta = data?.meta;
  const weekOptions = summary?.weeksInMonth?.length ? summary.weeksInMonth : weeks;

  return (
    <div className="space-y-4">
      <Card className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-2 lg:grid-cols-5">
        <Field label="Month">
          <Select
            value={table.filters.month}
            onChange={(e) => {
              const month = e.target.value;
              const nextWeeks = months.find((m) => m.month === month)?.weeks || [];
              table.setManyFilters({
                month,
                week: String(nextWeeks[nextWeeks.length - 1]?.week || 1),
              });
            }}
          >
            {months.map((m) => (
              <option key={m.month} value={m.month}>
                {m.label} ({m.month})
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Week (Mon–Sun IST)">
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
        </Field>
        <Field label="Status">
          <Select
            value={table.filters.status}
            onChange={(e) => table.setFilter('status', e.target.value)}
          >
            <option value="all">All with activity</option>
            <option value="completed">Completed (≥1 day tier)</option>
            <option value="missed">Missed (no day tier)</option>
          </Select>
        </Field>
        <Field label="Search">
          <Input
            placeholder="Name, mobile…"
            value={table.filters.search}
            onChange={(e) => table.setFilter('search', e.target.value)}
          />
        </Field>
        <div className="flex items-end">
          <Button variant="secondary" className="w-full" onClick={() => refetch()} loading={isFetching}>
            Refresh
          </Button>
        </div>
      </Card>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Metric label="Completed" value={summary ? summary.completed : '—'} sub="≥1 day with a tier" />
        <Metric label="Missed" value={summary ? summary.missed : '—'} sub="Active days, no tier" />
        <Metric
          label="Projected INR"
          value={summary ? `₹${fmtNumber(summary.totalInr)}` : '—'}
          sub={`${summary?.weekStart || '—'} → ${summary?.weekEnd || '—'}`}
        />
        <Metric label="Listeners" value={summary ? summary.listenersWithActivity : '—'} sub="With talk time this week" />
      </div>

      <Card>
        {isLoading && <LoadingBlock label="Loading weekly report…" />}
        {error && <ErrorState error={error} />}
        {!isLoading && !error && rows.length === 0 && (
          <EmptyState icon={Gift} title="No activity this week" description="No listener talk-time in the selected week." />
        )}
        {!isLoading && !error && rows.length > 0 && (
          <>
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-ink-200 text-left text-sm">
                <thead className="bg-ink-50 text-xs font-semibold text-ink-600">
                  <tr>
                    <th className="px-4 py-3">Listener</th>
                    <th className="px-4 py-3">Days completed</th>
                    <th className="px-4 py-3">Days missed</th>
                    <th className="px-4 py-3">Talk time</th>
                    <th className="px-4 py-3">Best tier</th>
                    <th className="px-4 py-3">Bonus</th>
                    <th className="px-4 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-ink-100 bg-white">
                  {rows.map((row) => (
                    <tr key={row.listenerId} className="hover:bg-ink-50/60">
                      <td className="px-4 py-3">
                        <p className="font-semibold text-ink-900">{row.displayName || row.name}</p>
                        <p className="text-xs text-ink-400">{row.mobile || '—'}</p>
                      </td>
                      <td className="px-4 py-3 text-ink-800">{row.daysCompleted}</td>
                      <td className="px-4 py-3 text-ink-800">{row.daysMissed}</td>
                      <td className="px-4 py-3">
                        <p className="font-medium">{row.totalFormatted}</p>
                        <p className="text-xs text-ink-400">{row.totalHours}h</p>
                      </td>
                      <td className="px-4 py-3">{row.bestTierHours ? `${row.bestTierHours}h` : '—'}</td>
                      <td className="px-4 py-3 font-semibold text-brand-700">
                        ₹{fmtNumber(row.totalAmountInr)}
                      </td>
                      <td className="px-4 py-3">
                        <Badge tone={row.status === 'completed' ? 'success' : 'warning'}>
                          {row.status}
                        </Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {meta && meta.totalPages > 1 && (
              <div className="border-t border-ink-100 p-3">
                <Pagination
                  page={meta.page}
                  limit={meta.limit}
                  total={meta.total}
                  totalPages={meta.totalPages}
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

function PreferenceDefaultPanel() {
  const { can } = useAuth();
  const writable = can(P.BONUSES_WRITE);
  const queryClient = useQueryClient();
  const table = useTableState({}, { limit: 20 });

  const statusQuery = useQuery({
    queryKey: qk.bonusPreferenceStatus,
    queryFn: () => bonusesApi.preferenceStatus(),
  });

  const runsQuery = useQuery({
    queryKey: qk.bonusPreferenceDefaultRuns(table.params),
    queryFn: () => bonusesApi.preferenceDefaultRuns(table.params),
  });

  const runMutation = useApiMutation({
    mutationFn: (body) => bonusesApi.preferenceDefaultRun(body),
    successMessage: (data) =>
      data?.skipped
        ? `Skipped: ${data.reason || 'before deadline'}`
        : `Defaulted ${data?.defaultedToWeekly ?? 0} listeners to WEEKLY`,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['bonuses', 'preference'] });
    },
  });

  if (statusQuery.isLoading) return <LoadingBlock label="Loading preference status…" />;
  if (statusQuery.error) return <ErrorState error={statusQuery.error} />;

  const status = statusQuery.data || {};
  const runs = runsQuery.data?.data || [];
  const meta = runsQuery.data?.meta || {};

  return (
    <div className="space-y-4">
      <Card className="space-y-3 p-4">
        <h3 className="font-semibold text-ink-900">WEEKLY vs DAILY preference</h3>
        <p className="text-xs text-ink-500">
          First selection open until Friday 09:00 IST. That cron (or this manual run) defaults
          then-unset listeners to WEEKLY — it never overrides an existing choice, and never
          auto-sets listeners approved after the deadline (they must pick their first
          preference).
        </p>
        <div className="grid gap-3 sm:grid-cols-3">
          <Metric
            label="First-selection window"
            value={status.firstSelectionWindowOpen ? 'Open' : 'Closed'}
          />
          <Metric
            label="Deadline (IST)"
            value={status.firstSelectionDeadlineAt || '—'}
            sub={status.timezone || 'Asia/Kolkata'}
          />
          <Metric label="Unset default" value={status.defaultUnsetTo || 'WEEKLY'} />
        </div>
        {writable && (
          <div className="flex flex-wrap gap-2">
            <Button
              loading={runMutation.isPending}
              onClick={() => runMutation.mutate({ dryRun: false })}
            >
              <Play className="size-4" />
              Run default → WEEKLY
            </Button>
            <Button
              variant="secondary"
              loading={runMutation.isPending}
              onClick={() => runMutation.mutate({ dryRun: true })}
            >
              Dry run
            </Button>
          </div>
        )}
        {runMutation.error && <ErrorState error={runMutation.error} compact />}
        {runMutation.data && (
          <pre className="overflow-auto rounded-lg bg-ink-50 p-3 text-xs text-ink-700">
            {JSON.stringify(runMutation.data, null, 2)}
          </pre>
        )}
      </Card>

      <Card className="overflow-hidden">
        <div className="border-b border-ink-100 px-4 py-3">
          <h3 className="text-sm font-semibold text-ink-900">Automatic / manual run log</h3>
        </div>
        {runsQuery.isLoading ? (
          <LoadingBlock label="Loading runs…" />
        ) : runs.length === 0 ? (
          <EmptyState title="No preference default runs yet" />
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-ink-200 text-sm">
              <thead className="bg-ink-50 text-xs font-semibold text-ink-600">
                <tr>
                  <th className="px-4 py-2.5 text-left">When</th>
                  <th className="px-4 py-2.5 text-left">Triggered by</th>
                  <th className="px-4 py-2.5 text-left">Defaulted</th>
                  <th className="px-4 py-2.5 text-left">Already set</th>
                  <th className="px-4 py-2.5 text-left">Dry run</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ink-100 bg-white">
                {runs.map((row) => (
                  <tr key={row.id}>
                    <td className="px-4 py-2 text-ink-700">
                      {row.createdAt ? new Date(row.createdAt).toLocaleString() : '—'}
                    </td>
                    <td className="px-4 py-2 font-mono text-xs text-ink-800">{row.triggeredBy}</td>
                    <td className="px-4 py-2 tabular">{row.defaultedToWeekly}</td>
                    <td className="px-4 py-2 tabular">{row.skippedAlreadySet}</td>
                    <td className="px-4 py-2">
                      {row.dryRun ? <Badge tone="warning">Dry</Badge> : <Badge tone="success">Live</Badge>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <Pagination
              meta={meta}
              onPageChange={table.setPage}
              onLimitChange={table.changeLimit}
            />
          </div>
        )}
      </Card>
    </div>
  );
}

export function DailyHourBonusPage() {
  const [tab, setTab] = useState('settings');

  return (
    <div className="space-y-6">
      <PageHeader
        title="Daily hour bonus"
        description="Configurable IST daily talk-time ladder for listeners. Interval N → N…24h; higher tier replaces lower same day. Preference tab manages WEEKLY vs DAILY choice defaults."
      />

      <div className="flex flex-wrap gap-2">
        {[
          { id: 'settings', label: 'Settings' },
          { id: 'daily', label: 'Daily report' },
          { id: 'weekly', label: 'Weekly report' },
          { id: 'preference', label: 'Preference defaults' },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={[
              'rounded-lg px-3 py-1.5 text-sm font-medium transition',
              tab === t.id
                ? 'bg-brand-600 text-white shadow-sm'
                : 'bg-white text-ink-700 ring-1 ring-inset ring-ink-200 hover:bg-ink-50',
            ].join(' ')}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'settings' && <SettingsPanel />}
      {tab === 'daily' && <DailyReportPanel />}
      {tab === 'weekly' && <WeeklyReportPanel />}
      {tab === 'preference' && <PreferenceDefaultPanel />}
    </div>
  );
}

export default DailyHourBonusPage;
