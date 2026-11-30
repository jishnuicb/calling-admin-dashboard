import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Gift, Play } from 'lucide-react';
import { dailySpendersApi } from '../api/endpoints';
import { qk } from '../api/queryKeys';
import { useApiMutation } from '../hooks/useApiMutation';
import { useAuth } from '../auth/AuthContext';
import { P } from '../auth/permissions';
import { DataTable, FilterBar, Pagination } from '../components/DataTable';
import {
  Badge,
  Button,
  Card,
  ErrorState,
  Field,
  Input,
  LoadingBlock,
  Modal,
  PageHeader,
  Toggle,
} from '../components/ui';
import { useTableState } from '../hooks/useTableState';
import { fmtDateTime, fmtMoney, fmtNumber, fmtTokens, shortId } from '../lib/format';
import { AdminMaskedName } from '../components/AdminMaskedName';

/** Awards store recharge INR as paise (×100) in spentTokens. */
function storedToRupeesSafe(stored) {
  if (stored == null) return null;
  return (Number(stored) || 0) / 100;
}

function giftKindLabel(giftKind, source, triggeredBy) {
  const kind =
    giftKind ||
    (source === 'AUTOMATIC'
      ? 'AUTO'
      : triggeredBy === 'ADMIN_SINGLE'
        ? 'MANUAL_SINGLE'
        : 'MANUAL_BULK');
  if (kind === 'AUTO') return 'Auto';
  if (kind === 'MANUAL_SINGLE') return 'Single';
  return 'Bulk';
}

function giftKindTone(giftKind, source, triggeredBy) {
  const kind =
    giftKind ||
    (source === 'AUTOMATIC'
      ? 'AUTO'
      : triggeredBy === 'ADMIN_SINGLE'
        ? 'MANUAL_SINGLE'
        : 'MANUAL_BULK');
  if (kind === 'AUTO') return 'brand';
  if (kind === 'MANUAL_SINGLE') return 'success';
  return 'info';
}

function useWritable() {
  const { can, isSubadmin } = useAuth();
  if (isSubadmin) return false;
  return can(P.BONUSES_WRITE, P.WALLET_ADJUST);
}

function SettingsCard() {
  const writable = useWritable();
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: qk.dailySpendersSettings,
    queryFn: () => dailySpendersApi.settings(),
  });
  const [form, setForm] = useState({
    enabled: false,
    minRechargeRupees: 100,
    rewardTokens: 10,
  });

  useEffect(() => {
    if (!data) return;
    setForm({
      enabled: Boolean(data.enabled),
      minRechargeRupees: data.minRechargeRupees ?? data.minSpendTokens ?? 100,
      rewardTokens: data.rewardTokens ?? 10,
    });
  }, [data]);

  const save = useApiMutation({
    mutationFn: (body) => dailySpendersApi.updateSettings(body),
    successMessage: 'Daily spend gift settings saved',
    invalidate: [['daily-spenders']],
  });

  if (isLoading) return <LoadingBlock label="Loading settings…" />;
  if (error) return <ErrorState error={error} onRetry={refetch} />;

  return (
    <Card
      title="Automatic next-day gift (cron)"
      description={`${data?.scheduleLabel || 'Daily at 12:00 AM IST'}. If a user recharged ≥ ₹X yesterday (IST successful payments), credit Y tokens at midnight — strictly once per recharge day (skips if already single/bulk/auto gifted). Ledger: “DailySpend Auto Gift (YYYY-MM-DD)”.`}
    >
      <div className="grid gap-4 sm:grid-cols-3">
        <div>
          <p className="mb-1.5 text-sm font-medium text-ink-700">
            {form.enabled ? 'Enabled' : 'Disabled'}
          </p>
          <Toggle
            checked={form.enabled}
            disabled={!writable || save.isPending}
            onChange={(checked) => setForm((f) => ({ ...f, enabled: checked }))}
            label={form.enabled ? 'On' : 'Off'}
          />
        </div>
        <Field label="Min recharge X (₹)" hint="Previous IST day successful payment total (net of refunds).">
          <Input
            type="number"
            min={0}
            step="1"
            value={form.minRechargeRupees}
            disabled={!writable || save.isPending}
            onChange={(e) =>
              setForm((f) => ({ ...f, minRechargeRupees: Number(e.target.value) || 0 }))
            }
          />
        </Field>
        <Field label="Reward Y (tokens)" hint="Credited next day by cron / bulk.">
          <Input
            type="number"
            min={0}
            value={form.rewardTokens}
            disabled={!writable || save.isPending}
            onChange={(e) =>
              setForm((f) => ({ ...f, rewardTokens: Number(e.target.value) || 0 }))
            }
          />
        </Field>
      </div>
      {writable && (
        <div className="mt-4">
          <Button
            loading={save.isPending}
            onClick={() => save.mutate(form)}
            disabled={save.isPending}
          >
            Save settings
          </Button>
        </div>
      )}
    </Card>
  );
}

function GiftModal({ row, day, defaultTokens, onClose }) {
  const [tokens, setTokens] = useState(defaultTokens || 10);
  const mutation = useApiMutation({
    mutationFn: () =>
      dailySpendersApi.giftUser({
        userId: row.userId,
        tokens: Number(tokens),
        spendDay: day,
      }),
    successMessage: 'DailySpend Single Gift credited',
    invalidate: [['daily-spenders'], ['wallet']],
    onSuccess: onClose,
  });

  return (
    <Modal
      open
      onClose={onClose}
      title="Gift tokens (daily recharge)"
      description="One gift per recharge day only. Ledger: “DailySpend Single Gift (recharge day)” — not bulk and not Admin adjustment."
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button
            loading={mutation.isPending}
            disabled={!tokens || Number(tokens) <= 0}
            onClick={() => mutation.mutate()}
          >
            <Gift className="size-4" />
            Gift {fmtTokens(Number(tokens) || 0)}
          </Button>
        </>
      }
    >
      <div className="space-y-3 text-sm">
        <p>
          <span className="text-ink-500">User</span>{' '}
          <span className="font-medium">{row.name || shortId(row.userId)}</span>
        </p>
        <p>
          Recharged today:{' '}
          <span className="font-medium tabular">
            {fmtMoney(row.rechargeRupees ?? row.tokensSpent)}
          </span>
          {' · '}
          Balance: <span className="font-medium tabular">{fmtTokens(row.walletBalance)}</span>
        </p>
        <Field label="Tokens to gift">
          <Input
            type="number"
            min={1}
            value={tokens}
            onChange={(e) => setTokens(e.target.value)}
          />
        </Field>
        {mutation.error && <ErrorState error={mutation.error} compact />}
      </div>
    </Modal>
  );
}

function EligibleUsersList({ sample, eligibleCount }) {
  const rows = Array.isArray(sample) ? sample : [];
  if (!rows.length) {
    return <p className="mt-2 text-xs text-ink-500">No eligible users.</p>;
  }
  return (
    <div className="mt-2 max-h-56 overflow-auto rounded-lg border border-ink-100">
      <table className="w-full text-left text-sm">
        <thead className="sticky top-0 bg-ink-50 text-xs text-ink-500">
          <tr>
            <th className="px-3 py-1.5 font-medium">User</th>
            <th className="px-3 py-1.5 font-medium">Mobile</th>
            <th className="px-3 py-1.5 text-right font-medium">Recharged</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.userId} className="border-t border-ink-50">
              <td className="px-3 py-1.5">
                <AdminMaskedName name={row.name} originalName={row.originalName} />
                <p className="font-mono text-[11px] text-ink-500">
                  {row.publicId || shortId(row.userId)}
                </p>
              </td>
              <td className="px-3 py-1.5 text-xs text-ink-600">{row.mobile || '—'}</td>
              <td className="px-3 py-1.5 text-right tabular font-medium">
                {fmtMoney(row.rechargeRupees)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {eligibleCount > rows.length && (
        <p className="border-t border-ink-50 px-3 py-1.5 text-xs text-ink-500">
          Showing {rows.length} of {fmtNumber(eligibleCount)}
        </p>
      )}
    </div>
  );
}

function ManualBulkCard() {
  const writable = useWritable();
  const [spendDay, setSpendDay] = useState('');
  const [rewardTokens, setRewardTokens] = useState('');
  const [minRechargeRupees, setMinRechargeRupees] = useState('');
  const [previewParams, setPreviewParams] = useState(null);

  const preview = useQuery({
    queryKey: qk.dailySpendersPreviewManual(previewParams || {}),
    queryFn: () => dailySpendersApi.previewManual(previewParams),
    enabled: Boolean(previewParams),
  });

  const run = useApiMutation({
    mutationFn: (body) => dailySpendersApi.runManual(body),
    successMessage: 'Manual bulk daily-spend gift finished',
    invalidate: [['daily-spenders'], ['wallet']],
  });

  return (
    <Card
      title="Manual bulk gift"
      description="Preview eligible rechargers for an IST day, then credit. Strictly skips anyone already gifted that recharge day. Ledger: “DailySpend Manual Bulk Gift (YYYY-MM-DD)”."
    >
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label="Recharge day (IST)" hint="Defaults to today if empty.">
          <Input type="date" value={spendDay} onChange={(e) => setSpendDay(e.target.value)} />
        </Field>
        <Field label="Min recharge ₹ override">
          <Input
            type="number"
            min={0}
            placeholder="Settings default"
            value={minRechargeRupees}
            onChange={(e) => setMinRechargeRupees(e.target.value)}
          />
        </Field>
        <Field label="Reward override">
          <Input
            type="number"
            min={1}
            placeholder="Settings default"
            value={rewardTokens}
            onChange={(e) => setRewardTokens(e.target.value)}
          />
        </Field>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        <Button
          variant="secondary"
          onClick={() =>
            setPreviewParams({
              spendDay: spendDay || undefined,
              minRechargeRupees:
                minRechargeRupees !== '' ? Number(minRechargeRupees) : undefined,
              rewardTokens: rewardTokens !== '' ? Number(rewardTokens) : undefined,
            })
          }
        >
          Preview
        </Button>
        {writable && (
          <Button
            loading={run.isPending}
            onClick={() =>
              run.mutate({
                spendDay: spendDay || undefined,
                minRechargeRupees:
                  minRechargeRupees !== '' ? Number(minRechargeRupees) : undefined,
                rewardTokens: rewardTokens !== '' ? Number(rewardTokens) : undefined,
              })
            }
          >
            <Play className="size-4" />
            Run bulk gift
          </Button>
        )}
      </div>
      {preview.isFetching && <p className="mt-3 text-xs text-ink-500">Loading preview…</p>}
      {preview.data && (
        <div className="mt-3 rounded-lg bg-ink-50 px-3 py-2 text-sm text-ink-700">
          <p>
            Recharge day <span className="font-mono">{preview.data.spendDay}</span>
            {' · '}
            Eligible <span className="font-medium">{fmtNumber(preview.data.eligibleCount)}</span>
            {' · '}
            Would credit{' '}
            <span className="font-medium">{fmtTokens(preview.data.totalTokensWouldCredit)}</span>
            {' @ '}
            {fmtTokens(preview.data.rewardTokens)} each (min recharge{' '}
            {fmtMoney(preview.data.minRechargeRupees ?? preview.data.minSpendTokens)})
            {preview.data.alreadyGiftedCount > 0 && (
              <>
                {' · '}
                Already gifted{' '}
                <span className="font-medium">{fmtNumber(preview.data.alreadyGiftedCount)}</span>
                {' (excluded)'}
              </>
            )}
          </p>
          <EligibleUsersList
            sample={preview.data.sample}
            eligibleCount={preview.data.eligibleCount}
          />
        </div>
      )}
      {run.error && <div className="mt-2"><ErrorState error={run.error} compact /></div>}
    </Card>
  );
}

function AutoPreviewCard() {
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: qk.dailySpendersPreviewAuto({}),
    queryFn: () => dailySpendersApi.previewAutomatic(),
  });

  if (isLoading) return <LoadingBlock label="Loading auto preview…" />;
  if (error) return <ErrorState error={error} onRetry={refetch} />;

  return (
    <Card
      title="Who gets tonight’s auto gift?"
      description={`Based on recharge day ${data.spendDay} (yesterday IST). Cron credits on ${data.giftDay} if enabled. Skips anyone already gifted for that day (manual or prior).`}
    >
      <p className="text-sm text-ink-700">
        Eligible <span className="font-semibold tabular">{fmtNumber(data.eligibleCount)}</span>
        {data.alreadyGiftedCount > 0 && (
          <>
            {' · '}
            Already gifted{' '}
            <span className="font-semibold tabular">{fmtNumber(data.alreadyGiftedCount)}</span>
            {' (skipped)'}
          </>
        )}
        {' · '}
        Would credit{' '}
        <span className="font-semibold tabular">{fmtTokens(data.totalTokensWouldCredit)}</span>
        {' '}
        (min {fmtMoney(data.minRechargeRupees ?? data.minSpendTokens)}, reward{' '}
        {fmtTokens(data.rewardTokens)})
        {' · '}
        Auto {data.enabled ? <Badge tone="success">on</Badge> : <Badge tone="neutral">off</Badge>}
      </p>
      <EligibleUsersList sample={data.sample} eligibleCount={data.eligibleCount} />
    </Card>
  );
}

function AwardsTodayCard() {
  const table = useTableState({});
  const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: qk.dailySpendersAwards({ giftDay: today, ...table.params }),
    queryFn: () => dailySpendersApi.awards({ giftDay: today, ...table.params }),
  });

  const columns = [
    {
      key: 'user',
      header: 'User',
      render: (row) => (
        <div className="min-w-0">
          <AdminMaskedName name={row.name} originalName={row.originalName} />
          <p className="font-mono text-[11px] text-ink-500">{row.publicId || shortId(row.userId)}</p>
        </div>
      ),
    },
    {
      key: 'source',
      header: 'Source',
      render: (row) => (
        <Badge tone={giftKindTone(row.giftKind, row.source, row.triggeredBy)}>
          {giftKindLabel(row.giftKind, row.source, row.triggeredBy)}
        </Badge>
      ),
    },
    {
      key: 'spent',
      header: 'Recharged (day)',
      align: 'right',
      render: (row) => fmtMoney(row.rechargeRupees ?? storedToRupeesSafe(row.spentTokens)),
    },
    {
      key: 'gifted',
      header: 'Gifted',
      align: 'right',
      render: (row) => fmtTokens(row.tokensAwarded),
    },
    {
      key: 'days',
      header: 'Recharge → gift',
      render: (row) => (
        <span className="text-xs text-ink-600">
          {row.spendDay} → {row.giftDay}
        </span>
      ),
    },
    {
      key: 'at',
      header: 'When',
      render: (row) => <span className="text-xs text-ink-600">{fmtDateTime(row.createdAt)}</span>,
    },
  ];

  return (
    <Card
      title="Gifts issued today (IST)"
      description="Credited gifts with giftDay = today. Labels: Auto · Bulk · Single. Max one credit per user per recharge day."
      bodyClassName=""
    >
      <DataTable
        columns={columns}
        rows={data?.data}
        loading={isLoading}
        error={error}
        onRetry={refetch}
        emptyTitle="No daily-spend gifts credited today"
      />
      <Pagination
        meta={data?.meta}
        onPageChange={table.setPage}
        onLimitChange={table.changeLimit}
      />
    </Card>
  );
}

export function DailySpendersPage() {
  const writable = useWritable();
  const [giftRow, setGiftRow] = useState(null);
  const table = useTableState({ day: '', minSpend: '' });

  const params = {
    ...table.params,
    day: table.filters.day || undefined,
    minSpend: table.filters.minSpend !== '' ? Number(table.filters.minSpend) : undefined,
  };

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: qk.dailySpenders(params),
    queryFn: () => dailySpendersApi.spenders(params),
  });

  const columns = [
    {
      key: 'rank',
      header: '#',
      render: (row) => <span className="text-xs text-ink-500 tabular">{row.rank}</span>,
    },
    {
      key: 'user',
      header: 'User',
      render: (row) => (
        <div className="min-w-0">
          <AdminMaskedName name={row.name} originalName={row.originalName} />
          <p className="truncate text-xs text-ink-500">{row.mobile || '—'}</p>
          <p className="font-mono text-[11px] text-ink-500">{row.publicId || shortId(row.userId)}</p>
        </div>
      ),
    },
    {
      key: 'spent',
      header: 'Recharged',
      align: 'right',
      render: (row) => (
        <span className="font-medium tabular text-ink-900">
          {fmtMoney(row.rechargeRupees ?? row.tokensSpent)}
        </span>
      ),
    },
    {
      key: 'balance',
      header: 'Balance tokens',
      align: 'right',
      render: (row) => <span className="tabular text-ink-800">{fmtTokens(row.walletBalance)}</span>,
    },
    {
      key: 'gifts',
      header: 'Gifts (this day)',
      render: (row) =>
        row.giftsOnSpendDay?.length ? (
          <div className="flex flex-col gap-0.5">
            {row.giftsOnSpendDay.map((g, i) => (
              <Badge key={i} tone={giftKindTone(g.giftKind, g.source, g.triggeredBy)}>
                {giftKindLabel(g.giftKind, g.source, g.triggeredBy)} +{fmtTokens(g.tokens)}
              </Badge>
            ))}
          </div>
        ) : (
          <span className="text-xs text-ink-400">—</span>
        ),
    },
    ...(writable
      ? [
          {
            key: 'actions',
            header: '',
            align: 'right',
            render: (row) => (
              <Button
                size="sm"
                variant="secondary"
                disabled={Boolean(row.giftsOnSpendDay?.length)}
                title={
                  row.giftsOnSpendDay?.length
                    ? 'Already gifted for this recharge day'
                    : 'Gift once for this recharge day'
                }
                onClick={(e) => {
                  e.stopPropagation();
                  setGiftRow(row);
                }}
              >
                <Gift className="size-3.5" />
                {row.giftsOnSpendDay?.length ? 'Already gifted' : 'Gift tokens'}
              </Button>
            ),
          },
        ]
      : []),
  ];

  return (
    <>
      <PageHeader
        title="Daily spenders"
        description="IST day (12:00 AM – 11:59 PM Asia/Kolkata). Ranked by successful recharge amount (INR, net of refunds). Auto gift runs next midnight for recharge ≥ ₹X."
      />

      <div className="mb-4 space-y-4">
        <SettingsCard />
        <AutoPreviewCard />
        <ManualBulkCard />
      </div>

      <Card
        title={`Rechargers · ${data?.day || 'today'} (IST)`}
        description="Highest recharge first. Gift button = Single gift (once per recharge day). Bulk uses a separate ledger name."
        bodyClassName=""
      >
        <FilterBar onReset={table.isFiltered ? table.reset : undefined}>
          <Field label="Day (IST)" className="w-40">
            <Input
              type="date"
              value={table.filters.day}
              onChange={(e) => table.setFilter('day', e.target.value)}
            />
          </Field>
          <Field label="Min recharge ₹" className="w-36">
            <Input
              type="number"
              min={0}
              value={table.filters.minSpend}
              onChange={(e) => table.setFilter('minSpend', e.target.value)}
              placeholder="0"
            />
          </Field>
        </FilterBar>
        <DataTable
          columns={columns}
          rows={data?.data}
          loading={isLoading}
          error={error}
          onRetry={refetch}
          emptyTitle="No rechargers for this IST day"
        />
        <Pagination
          meta={data?.meta}
          onPageChange={table.setPage}
          onLimitChange={table.changeLimit}
        />
      </Card>

      <div className="mt-4">
        <AwardsTodayCard />
      </div>

      {giftRow && (
        <GiftModal
          row={giftRow}
          day={data?.day}
          defaultTokens={data?.settings?.rewardTokens}
          onClose={() => setGiftRow(null)}
        />
      )}
    </>
  );
}
