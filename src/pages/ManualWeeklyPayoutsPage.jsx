import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Download } from 'lucide-react';
import { manualWeeklyPayoutsApi } from '../api/endpoints';
import { qk } from '../api/queryKeys';
import { useApiMutation } from '../hooks/useApiMutation';
import { useAuth } from '../auth/AuthContext';
import { P } from '../auth/permissions';
import { DataTable, FilterBar, Pagination } from '../components/DataTable';
import {
  Button,
  Card,
  ErrorState,
  Field,
  Input,
  Modal,
  PageHeader,
  Select,
  StatusBadge,
  Textarea,
} from '../components/ui';
import { useTableState } from '../hooks/useTableState';
import { fmtDateTime, fmtPaise, shortId } from '../lib/format';
import { useToast } from '../components/ui/Toast';

function fmtDurationSafe(seconds) {
  const s = Math.max(0, Math.trunc(seconds || 0));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return m ? `${m}m ${r}s` : `${r}s`;
}

function rupeesInputToPaise(value) {
  const n = Number(String(value || '').trim());
  if (!Number.isFinite(n) || n < 0) return null;
  return Math.round(n * 100);
}

function paiseToRupeesInput(paise) {
  return Number((Number(paise || 0) / 100).toFixed(2));
}

function BankCell({ bankDetails }) {
  if (!bankDetails?.provided) {
    return <span className="text-xs text-ink-400">No bank</span>;
  }
  return (
    <div className="min-w-0 text-xs">
      <p className="truncate font-medium text-ink-800">{bankDetails.accountHolderName || '—'}</p>
      <p className="font-mono text-ink-600">{bankDetails.bankAccountNumberMasked || '—'}</p>
      <p className="font-mono text-ink-500">
        {bankDetails.ifscCodeMasked || '—'}
        {bankDetails.bankName ? ` · ${bankDetails.bankName}` : ''}
      </p>
    </div>
  );
}

function DownloadExportModal({ open, onClose, scope, filters }) {
  const toast = useToast();
  const [format, setFormat] = useState('csv');
  const [decryptionKey, setDecryptionKey] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  const run = async () => {
    setBusy(true);
    setError(null);
    try {
      await manualWeeklyPayoutsApi.export({
        scope,
        format,
        decryptionKey: decryptionKey.trim() || undefined,
        ...filters,
      });
      toast.success(
        decryptionKey.trim()
          ? 'Downloaded with unmasked mobile and bank details'
          : 'Downloaded (mobile and bank details masked)',
      );
      onClose();
    } catch (err) {
      setError(err);
      toast.error(err);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Download payouts"
      description="Uses the filters currently applied on this tab. Leave decryption key empty for masked mobile/account/IFSC; enter the permanent key to unmask."
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={run} loading={busy}>
            <Download className="size-4" />
            Download
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {error && <ErrorState error={error} compact />}
        {/* Chrome password autofill targets the nearest text input (Search).
            Decoys absorb username/password so page filters stay empty. */}
        <div
          aria-hidden="true"
          style={{ position: 'absolute', left: '-9999px', height: 0, overflow: 'hidden' }}
        >
          <input type="text" name="username" autoComplete="username" tabIndex={-1} readOnly />
          <input
            type="password"
            name="password"
            autoComplete="current-password"
            tabIndex={-1}
            readOnly
          />
        </div>
        <Field label="Format">
          <Select value={format} onChange={(e) => setFormat(e.target.value)}>
            <option value="csv">CSV</option>
            <option value="xlsx">XLSX (Excel)</option>
          </Select>
        </Field>
        <Field label="Decryption key (optional)">
          <Input
            type="password"
            name="payout-export-decryption-key"
            autoComplete="new-password"
            data-1p-ignore="true"
            data-lpignore="true"
            data-form-type="other"
            spellCheck={false}
            value={decryptionKey}
            onChange={(e) => setDecryptionKey(e.target.value)}
            placeholder="Same permanent key as Reveal phone & bank"
          />
          <p className="mt-1 text-[11px] text-ink-500">
            Leave empty for masked mobile + account/IFSC. To unmask, paste the exact permanent key
            (same as Listener detail → Reveal phone & bank). Prefer XLSX for Excel. Extra
            spaces/hidden characters are stripped; a wrong key always returns Invalid decryption
            key.
          </p>
        </Field>
      </div>
    </Modal>
  );
}

function WeekDetailModal({ listenerUserId, weekStart, onClose }) {
  const canWrite = useAuth().can(P.PAYOUTS_WRITE);
  const [extraRupees, setExtraRupees] = useState('');
  const [note, setNote] = useState('');

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: qk.manualWeeklyDetail(listenerUserId, weekStart),
    queryFn: () => manualWeeklyPayoutsApi.detail(listenerUserId, { weekStart }),
    enabled: Boolean(listenerUserId && weekStart),
  });

  useEffect(() => {
    if (!data) return;
    setExtraRupees(String(paiseToRupeesInput(data.extraAmountPaise)));
    setNote(data.note || '');
  }, [data?.id, data?.extraAmountPaise, data?.note, data?.status, listenerUserId, weekStart]);

  const invalidate = [
    ['manual-weekly-payouts'],
    ['earnings'],
    qk.manualWeeklyDetail(listenerUserId, weekStart),
  ];

  const update = useApiMutation({
    mutationFn: () => {
      const extraAmountPaise = rupeesInputToPaise(extraRupees);
      if (extraAmountPaise === null) throw new Error('Extra amount must be a non-negative number');
      return manualWeeklyPayoutsApi.update(listenerUserId, {
        weekStart,
        extraAmountPaise,
        note: note.trim() || null,
      });
    },
    successMessage: 'Settlement updated',
    invalidate,
  });

  const markPaid = useApiMutation({
    mutationFn: () => {
      const extraAmountPaise = rupeesInputToPaise(extraRupees);
      if (extraAmountPaise === null) throw new Error('Extra amount must be a non-negative number');
      return manualWeeklyPayoutsApi.markPaid(listenerUserId, {
        weekStart,
        extraAmountPaise,
        note: note.trim() || null,
      });
    },
    successMessage: 'Marked paid',
    invalidate,
  });

  const markUnpaid = useApiMutation({
    mutationFn: () => manualWeeklyPayoutsApi.markUnpaid(listenerUserId, { weekStart }),
    successMessage: 'Marked unpaid',
    invalidate,
  });

  const unpaid = data?.status !== 'PAID';
  const name =
    data?.listener?.displayName || data?.listener?.name || shortId(listenerUserId);

  return (
    <Modal
      open={Boolean(listenerUserId && weekStart)}
      onClose={onClose}
      title={data ? name : 'Weekly settlement'}
      description={
        data
          ? `${data.weekStartDate} → ${data.weekEndDate} · ${fmtPaise(data.totalAmountPaise)}`
          : undefined
      }
      size="lg"
      footer={
        <>
          {canWrite && unpaid && data && (
            <>
              <Button
                variant="secondary"
                onClick={() => update.mutate()}
                loading={update.isPending}
              >
                Save extra / note
              </Button>
              <Button onClick={() => markPaid.mutate()} loading={markPaid.isPending}>
                Mark paid
              </Button>
            </>
          )}
          {canWrite && !unpaid && data && (
            <>
              <Button
                variant="secondary"
                onClick={() => markPaid.mutate()}
                loading={markPaid.isPending}
                disabled={markUnpaid.isPending}
              >
                Sync listener paid status
              </Button>
              <Button
                variant="danger"
                onClick={() => markUnpaid.mutate()}
                loading={markUnpaid.isPending}
                disabled={markPaid.isPending}
              >
                Unsettle
              </Button>
            </>
          )}
          <Button variant="secondary" onClick={onClose}>
            Close
          </Button>
        </>
      }
    >
      {isLoading && <p className="text-sm text-ink-500">Loading…</p>}
      {error && <ErrorState error={error} onRetry={refetch} />}
      {(update.error || markPaid.error || markUnpaid.error) && (
        <ErrorState error={update.error || markPaid.error || markUnpaid.error} compact />
      )}
      {data && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-3">
            <div>
              <p className="text-xs text-ink-500">Status</p>
              <StatusBadge status={data.status} />
            </div>
            <div>
              <p className="text-xs text-ink-500">Call amount</p>
              <p className="font-medium">{fmtPaise(data.callAmountPaise)}</p>
              <p className="text-[11px] text-ink-500">
                {data.callCount} calls
                {data.callDuration ? ` · earned ${data.callDuration}` : ''}
                {data.callTotalDuration && data.callTotalDuration !== data.callDuration
                  ? ` · total ${data.callTotalDuration}`
                  : ''}
              </p>
            </div>
            <div>
              <p className="text-xs text-ink-500">Bonus amount</p>
              <p className="font-medium">{fmtPaise(data.bonusAmountPaise)}</p>
              <p className="text-[11px] text-ink-500">{data.bonusCount} bonuses</p>
            </div>
            <div>
              <p className="text-xs text-ink-500">Daily bonus</p>
              <p className="font-medium">{fmtPaise(data.dailyHourBonusAmountPaise)}</p>
              {data.dailyHourBonusCount != null && (
                <p className="text-[11px] text-ink-500">{data.dailyHourBonusCount} daily bonuses</p>
              )}
            </div>
            <div>
              <p className="text-xs text-ink-500">Extra</p>
              <p className="font-medium">{fmtPaise(data.extraAmountPaise)}</p>
            </div>
            <div>
              <p className="text-xs text-ink-500">Incentive</p>
              <p className="font-medium">{fmtPaise(data.incentiveAmountPaise)}</p>
              {data.incentiveCount != null && (
                <p className="text-[11px] text-ink-500">{data.incentiveCount} incentives</p>
              )}
            </div>
            <div>
              <p className="text-xs text-ink-500">Referral bonus</p>
              <p className="font-medium">{fmtPaise(data.referralBonusAmountPaise)}</p>
            </div>
            <div>
              <p className="text-xs text-ink-500">Total</p>
              <p className="font-semibold">{fmtPaise(data.totalAmountPaise)}</p>
            </div>
            <div>
              <p className="text-xs text-ink-500">Mobile</p>
              <p className="font-mono text-xs">{data.listener?.mobile || '—'}</p>
            </div>
            <div className="col-span-2 sm:col-span-3">
              <p className="text-xs text-ink-500">Bank (masked)</p>
              <BankCell bankDetails={data.bankDetails} />
            </div>
            {data.paidAt && (
              <div className="col-span-2">
                <p className="text-xs text-ink-500">Paid at</p>
                <p>{fmtDateTime(data.paidAt)}</p>
              </div>
            )}
          </div>

          {unpaid && canWrite && (
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Extra amount (₹)">
                <Input
                  type="number"
                  min="0"
                  step="0.01"
                  value={extraRupees}
                  onChange={(e) => setExtraRupees(e.target.value)}
                />
              </Field>
              <Field label="Note">
                <Textarea
                  rows={2}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Bank transfer reference, UTR, etc."
                />
              </Field>
            </div>
          )}

          {!unpaid && data.note && (
            <div>
              <p className="text-xs text-ink-500">Note</p>
              <p className="text-sm">{data.note}</p>
            </div>
          )}

          <div>
            <p className="mb-2 text-xs font-semibold uppercase text-ink-500">
              Calls included ({data.calls?.length || 0})
            </p>
            <ul className="max-h-48 space-y-1 overflow-y-auto text-xs">
              {(data.calls || []).length === 0 && (
                <li className="text-ink-500">No call earnings this week.</li>
              )}
              {(data.calls || []).map((e) => (
                <li
                  key={e.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded bg-ink-50 px-2 py-1.5"
                >
                  {e.callSessionId ? (
                    <Link
                      to={`/calls/${e.callSessionId}`}
                      className="font-mono text-brand-700 hover:underline"
                    >
                      {shortId(e.callSessionId)}
                    </Link>
                  ) : (
                    <span className="font-mono">{shortId(e.id)}</span>
                  )}
                  <StatusBadge status={e.status} />
                  <span>{fmtDurationSafe(e.durationSeconds)}</span>
                  <span className="text-ink-500">{fmtDateTime(e.createdAt)}</span>
                  <span className="font-medium">{fmtPaise(e.amountPaise)}</span>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <p className="mb-2 text-xs font-semibold uppercase text-ink-500">
              Bonuses included ({data.bonuses?.length || 0})
            </p>
            <ul className="max-h-36 space-y-1 overflow-y-auto text-xs">
              {(data.bonuses || []).length === 0 && (
                <li className="text-ink-500">No weekly bonus this week.</li>
              )}
              {(data.bonuses || []).map((e) => (
                <li
                  key={e.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded bg-ink-50 px-2 py-1.5"
                >
                  <span className="font-mono">{shortId(e.id)}</span>
                  <StatusBadge status={e.status} />
                  <span className="text-ink-500">{e.referenceId || 'WEEKLY_BONUS'}</span>
                  <span className="text-ink-500">{fmtDateTime(e.createdAt)}</span>
                  <span className="font-medium">{fmtPaise(e.amountPaise)}</span>
                </li>
              ))}
            </ul>
          </div>

          {Array.isArray(data.dailyHourBonuses) && (
            <div>
              <p className="mb-2 text-xs font-semibold uppercase text-ink-500">
                Daily bonuses included ({data.dailyHourBonuses.length})
              </p>
              <ul className="max-h-36 space-y-1 overflow-y-auto text-xs">
                {data.dailyHourBonuses.length === 0 && (
                  <li className="text-ink-500">No daily hour bonus this week.</li>
                )}
                {data.dailyHourBonuses.map((e) => (
                  <li
                    key={e.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded bg-ink-50 px-2 py-1.5"
                  >
                    <span className="font-mono">{shortId(e.id)}</span>
                    {e.status && <StatusBadge status={e.status} />}
                    <span className="text-ink-500">{e.referenceId || 'DAILY_HOUR_BONUS'}</span>
                    <span className="text-ink-500">{fmtDateTime(e.createdAt)}</span>
                    <span className="font-medium">{fmtPaise(e.amountPaise)}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {Array.isArray(data.incentives) && (
            <div>
              <p className="mb-2 text-xs font-semibold uppercase text-ink-500">
                Incentives included ({data.incentives.length})
              </p>
              <ul className="max-h-36 space-y-1 overflow-y-auto text-xs">
                {data.incentives.length === 0 && (
                  <li className="text-ink-500">No referral incentives this week.</li>
                )}
                {data.incentives.map((e) => (
                  <li
                    key={e.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded bg-ink-50 px-2 py-1.5"
                  >
                    <span className="font-mono">{shortId(e.id || e.referralId)}</span>
                    {e.status && <StatusBadge status={e.status} />}
                    <span className="text-ink-500">
                      {e.weekStartDate
                        ? `${e.weekStartDate}${e.weekEndDate ? ` → ${e.weekEndDate}` : ''}`
                        : e.referred?.displayName || e.referred?.name || 'REFERRAL_INCENTIVE'}
                    </span>
                    <span className="font-medium">{fmtPaise(e.amountPaise)}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </Modal>
  );
}

function isSettleableRow(row) {
  const bank =
    row?.weeklyBankPayableAmountPaise != null
      ? Number(row.weeklyBankPayableAmountPaise)
      : Number(row?.totalAmountPaise || 0);
  return row?.status !== 'PAID' && bank > 0;
}

function isRollableRow(row) {
  return isSettleableRow(row);
}

function BulkSettleModal({ open, onClose, weekStart, listenerUserIds, onDone }) {
  const [note, setNote] = useState('');
  const [result, setResult] = useState(null);

  const bulk = useApiMutation({
    mutationFn: () =>
      manualWeeklyPayoutsApi.bulkMarkPaid({
        weekStart,
        listenerUserIds,
        note: note.trim() || null,
      }),
    successMessage: (data) =>
      data?.failed
        ? `Settled ${data.succeeded} of ${data.requested} (${data.failed} failed)`
        : `Settled ${data?.succeeded || 0} payout(s)`,
    invalidate: [['manual-weekly-payouts'], ['earnings']],
    onSuccess: (data) => {
      setResult(data);
      onDone?.(data);
    },
  });

  useEffect(() => {
    if (!open) {
      setNote('');
      setResult(null);
    }
  }, [open]);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Bulk settle"
      description={`Mark ${listenerUserIds.length} selected unpaid payout(s) as paid for week ${weekStart}.`}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            {result ? 'Close' : 'Cancel'}
          </Button>
          {!result && (
            <Button onClick={() => bulk.mutate()} loading={bulk.isPending}>
              Mark {listenerUserIds.length} paid
            </Button>
          )}
        </>
      }
    >
      {bulk.error && <ErrorState error={bulk.error} compact />}
      {!result && (
        <Field label="Note (optional, applied to all)">
          <Textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} />
        </Field>
      )}
      {result && (
        <div className="space-y-2 text-sm">
          <p>
            Requested {result.requested} · Succeeded {result.succeeded} · Failed {result.failed}
          </p>
          {result.failed > 0 && (
            <ul className="max-h-48 space-y-1 overflow-y-auto text-xs text-ink-600">
              {(result.results || [])
                .filter((r) => !r.ok)
                .map((r) => (
                  <li key={r.listenerUserId}>
                    {shortId(r.listenerUserId)}: {r.message || r.error}
                  </li>
                ))}
            </ul>
          )}
        </div>
      )}
    </Modal>
  );
}

function WeekSheetTab() {
  const { can } = useAuth();
  const canWrite = can(P.PAYOUTS_WRITE);
  const [detail, setDetail] = useState(null);
  const [exportOpen, setExportOpen] = useState(false);
  const [selected, setSelected] = useState(() => new Set());
  const [bulkOpen, setBulkOpen] = useState(false);
  const [unsettlingId, setUnsettlingId] = useState(null);
  const [rollingId, setRollingId] = useState(null);

  const unsettle = useApiMutation({
    mutationFn: ({ listenerUserId, weekStart: ws }) =>
      manualWeeklyPayoutsApi.markUnpaid(listenerUserId, { weekStart: ws }),
    successMessage: 'Marked unpaid',
    invalidate: [['manual-weekly-payouts'], ['earnings']],
    onSuccess: () => setUnsettlingId(null),
    onError: () => setUnsettlingId(null),
  });

  const rollOne = useApiMutation({
    mutationFn: ({ listenerUserId, weekStart: ws }) =>
      manualWeeklyPayoutsApi.rollForward(listenerUserId, { weekStart: ws }),
    successMessage: (data) =>
      `Pushed ₹${Number(data?.rolledAmountRupees || 0).toFixed(2)} to ${data?.toWeekStartDate || 'next week'}`,
    invalidate: [['manual-weekly-payouts'], ['earnings']],
    onSuccess: () => setRollingId(null),
    onError: () => setRollingId(null),
  });

  const bulkRoll = useApiMutation({
    mutationFn: ({ weekStart: ws, maxAmountRupees }) =>
      manualWeeklyPayoutsApi.bulkRollForward({ weekStart: ws, maxAmountRupees }),
    successMessage: (data) =>
      `Rolled ${data?.succeeded || 0} of ${data?.requested || 0} (< ₹${data?.maxAmountRupees})`,
    invalidate: [['manual-weekly-payouts'], ['earnings']],
  });

  const weeksQuery = useQuery({
    queryKey: qk.manualWeeklyWeeks({ count: 5 }),
    queryFn: () => manualWeeklyPayoutsApi.weeks({ count: 5 }),
  });

  const weeks = weeksQuery.data?.weeks || [];
  const defaultWeek = weeks[0]?.weekStartDate || '';

  const table = useTableState({
    weekStart: '',
    status: '',
    search: '',
  });

  const weekStart = table.filters.weekStart || defaultWeek;

  const listParams = useMemo(
    () => ({
      ...table.params,
      weekStart: weekStart || undefined,
      status: table.filters.status || undefined,
      search: table.filters.search || undefined,
    }),
    [table.params, table.filters.status, table.filters.search, weekStart],
  );

  const exportFilters = useMemo(
    () => ({
      weekStart: weekStart || undefined,
      status: table.filters.status || undefined,
      search: table.filters.search || undefined,
    }),
    [weekStart, table.filters.status, table.filters.search],
  );

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: qk.manualWeeklyList(listParams),
    queryFn: () => manualWeeklyPayoutsApi.list(listParams),
    enabled: Boolean(weekStart),
  });

  const rows = data?.data || [];
  const summary = data?.summary;
  const settleableIds = useMemo(
    () => rows.filter(isSettleableRow).map((r) => r.listenerUserId),
    [rows],
  );

  useEffect(() => {
    setSelected(new Set());
  }, [weekStart, table.filters.status, table.filters.search, table.page]);

  const selectedIds = useMemo(() => [...selected], [selected]);
  const allSettleableSelected =
    settleableIds.length > 0 && settleableIds.every((id) => selected.has(id));

  const toggleOne = (id) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleAllSettleable = () => {
    setSelected((prev) => {
      if (settleableIds.length === 0) return prev;
      if (settleableIds.every((id) => prev.has(id))) {
        const next = new Set(prev);
        settleableIds.forEach((id) => next.delete(id));
        return next;
      }
      const next = new Set(prev);
      settleableIds.forEach((id) => next.add(id));
      return next;
    });
  };

  const columns = [
    ...(canWrite
      ? [
          {
            key: 'select',
            width: '40px',
            header: (
              <input
                type="checkbox"
                aria-label="Select all settleable on this page"
                checked={allSettleableSelected}
                disabled={settleableIds.length === 0}
                onChange={toggleAllSettleable}
              />
            ),
            render: (row) =>
              isSettleableRow(row) ? (
                <input
                  type="checkbox"
                  aria-label={`Select ${row.listenerUserId}`}
                  checked={selected.has(row.listenerUserId)}
                  onChange={() => toggleOne(row.listenerUserId)}
                  onClick={(e) => e.stopPropagation()}
                />
              ) : null,
          },
        ]
      : []),
    {
      key: 'listener',
      header: 'Listener',
      render: (row) => (
        <div className="min-w-0">
          <button
            type="button"
            onClick={() =>
              setDetail({ listenerUserId: row.listenerUserId, weekStart: row.weekStartDate })
            }
            className="truncate text-left text-sm font-medium text-brand-700 hover:underline"
          >
            {row.listener?.displayName || row.listener?.name || shortId(row.listenerUserId)}
          </button>
          <p className="font-mono text-[11px] text-ink-500">{row.listener?.mobile || '—'}</p>
        </div>
      ),
    },
    {
      key: 'bank',
      header: 'Bank (masked)',
      render: (row) => <BankCell bankDetails={row.bankDetails} />,
    },
    {
      key: 'call',
      header: 'Call amount',
      align: 'right',
      render: (row) => (
        <div className="text-right">
          <p className="font-medium">{fmtPaise(row.callAmountPaise)}</p>
          <p className="text-[11px] text-ink-500">
            {row.callCount} calls
            {row.callDuration ? ` · ${row.callDuration}` : ''}
          </p>
        </div>
      ),
    },
    {
      key: 'callTimeEarned',
      header: 'Earned time',
      align: 'right',
      render: (row) => (
        <span className="font-mono text-xs text-ink-700" title="Credited CALL earning duration">
          {row.callDuration || '00:00:00'}
        </span>
      ),
    },
    {
      key: 'callTimeTotal',
      header: 'Total call time',
      align: 'right',
      render: (row) => (
        <span className="font-mono text-xs text-ink-700" title="Full connected call duration">
          {row.callTotalDuration || row.callDuration || '00:00:00'}
        </span>
      ),
    },
    {
      key: 'bonus',
      header: 'Bonus',
      align: 'right',
      render: (row) => fmtPaise(row.bonusAmountPaise),
    },
    {
      key: 'dailyBonus',
      header: 'Daily bonus',
      align: 'right',
      render: (row) => (
        <div className="text-right">
          <p className="font-medium">{fmtPaise(row.dailyHourBonusAmountPaise)}</p>
          {row.dailyHourBonusCount ? (
            <p className="text-[11px] text-ink-500">{row.dailyHourBonusCount} days</p>
          ) : null}
        </div>
      ),
    },
    {
      key: 'extra',
      header: 'Extra',
      align: 'right',
      render: (row) => fmtPaise(row.extraAmountPaise),
    },
    {
      key: 'incentive',
      header: 'Incentive',
      align: 'right',
      render: (row) => fmtPaise(row.incentiveAmountPaise),
    },
    {
      key: 'referralBonus',
      header: 'Referral bonus',
      align: 'right',
      render: (row) => fmtPaise(row.referralBonusAmountPaise),
    },
    {
      key: 'total',
      header: 'Total',
      align: 'right',
      render: (row) => <span className="font-semibold">{fmtPaise(row.totalAmountPaise)}</span>,
    },
    {
      key: 'dailyPaid',
      header: 'Daily paid',
      align: 'right',
      render: (row) =>
        row.dailyPaidAmountPaise || row.dailyReservedAmountPaise ? (
          <div className="text-right text-xs">
            <p>{fmtPaise(row.dailyPaidAmountPaise || 0)}</p>
            {row.dailyReservedAmountPaise > 0 && (
              <p className="text-amber-700">reserved {fmtPaise(row.dailyReservedAmountPaise)}</p>
            )}
          </div>
        ) : (
          '—'
        ),
    },
    {
      key: 'weeklyBank',
      header: 'Weekly bank',
      align: 'right',
      render: (row) => (
        <div className="text-right">
          <span className="font-semibold text-ink-800">
            {fmtPaise(
              row.weeklyBankPayableAmountPaise != null
                ? row.weeklyBankPayableAmountPaise
                : row.totalAmountPaise,
            )}
          </span>
          {(row.carriedInPaise > 0 || row.rolledOutPaise > 0) && (
            <p className="text-[11px] text-ink-500">
              {row.carriedInPaise > 0 ? `+carry ${fmtPaise(row.carriedInPaise)}` : ''}
              {row.carriedInPaise > 0 && row.rolledOutPaise > 0 ? ' · ' : ''}
              {row.rolledOutPaise > 0
                ? `rolled ${fmtPaise(row.rolledOutPaise)}${
                    row.rolledToWeekStartDate ? ` → ${row.rolledToWeekStartDate}` : ''
                  }`
                : ''}
            </p>
          )}
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (row) => <StatusBadge status={row.status} />,
    },
    {
      key: 'actions',
      header: '',
      render: (row) => (
        <div className="flex flex-wrap items-center justify-end gap-1.5">
          <Button
            size="sm"
            variant="secondary"
            onClick={() =>
              setDetail({ listenerUserId: row.listenerUserId, weekStart: row.weekStartDate })
            }
          >
            {canWrite && row.status !== 'PAID' ? 'Settle' : 'View'}
          </Button>
          {canWrite && isRollableRow(row) && (
            <Button
              size="sm"
              variant="secondary"
              loading={rollingId === row.listenerUserId && rollOne.isPending}
              disabled={rollOne.isPending || bulkRoll.isPending}
              onClick={() => {
                const label =
                  row.listener?.displayName || row.listener?.name || shortId(row.listenerUserId);
                const amt = fmtPaise(
                  row.weeklyBankPayableAmountPaise != null
                    ? row.weeklyBankPayableAmountPaise
                    : row.totalAmountPaise,
                );
                if (
                  !window.confirm(
                    `Push ${amt} for ${label} to next week? Earnings stay pending until that week is settled.`,
                  )
                ) {
                  return;
                }
                setRollingId(row.listenerUserId);
                rollOne.mutate({
                  listenerUserId: row.listenerUserId,
                  weekStart: row.weekStartDate,
                });
              }}
            >
              Push next week
            </Button>
          )}
          {canWrite && row.status === 'PAID' && (
            <Button
              size="sm"
              variant="danger"
              loading={unsettlingId === row.listenerUserId && unsettle.isPending}
              disabled={unsettle.isPending}
              onClick={() => {
                const label =
                  row.listener?.displayName || row.listener?.name || shortId(row.listenerUserId);
                if (
                  !window.confirm(
                    `Unsettle ${label} for week ${row.weekStartDate}? This marks the payout unpaid again.`,
                  )
                ) {
                  return;
                }
                setUnsettlingId(row.listenerUserId);
                unsettle.mutate({
                  listenerUserId: row.listenerUserId,
                  weekStart: row.weekStartDate,
                });
              }}
            >
              Unsettle
            </Button>
          )}
        </div>
      ),
    },
  ];

  return (
    <>
      <Card>
        <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
          <FilterBar>
            <Field label="Week (last 5)">
              <Select
                value={table.filters.weekStart || defaultWeek}
                onChange={(e) => table.setFilter('weekStart', e.target.value)}
              >
                {weeks.map((w) => (
                  <option key={w.weekStartDate} value={w.weekStartDate}>
                    {w.label}
                    {w.isCurrent ? ' (current)' : ''}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Status">
              <Select
                value={table.filters.status}
                onChange={(e) => table.setFilter('status', e.target.value)}
              >
                <option value="">All</option>
                <option value="UNPAID">Unpaid</option>
                <option value="PAID">Paid</option>
              </Select>
            </Field>
            <Field label="Search">
              <Input
                name="weekly-payout-week-search"
                autoComplete="off"
                data-1p-ignore="true"
                data-lpignore="true"
                data-form-type="other"
                value={table.filters.search}
                onChange={(e) => table.setFilter('search', e.target.value)}
                placeholder="Name, mobile, user id"
              />
            </Field>
          </FilterBar>
          <div className="flex flex-wrap items-center gap-2">
            {canWrite && (
              <Button
                type="button"
                onClick={() => setBulkOpen(true)}
                disabled={!weekStart || selectedIds.length === 0}
              >
                Bulk settle{selectedIds.length ? ` (${selectedIds.length})` : ''}
              </Button>
            )}
            {canWrite && (
              <Button
                type="button"
                variant="secondary"
                loading={bulkRoll.isPending && bulkRoll.variables?.maxAmountRupees === 500}
                disabled={!weekStart || bulkRoll.isPending}
                onClick={() => {
                  if (
                    !window.confirm(
                      `Push all unpaid weekly-bank amounts < ₹500 for week ${weekStart} to next week?`,
                    )
                  ) {
                    return;
                  }
                  bulkRoll.mutate({ weekStart, maxAmountRupees: 500 });
                }}
              >
                Push &lt; ₹500 → next week
              </Button>
            )}
            {canWrite && (
              <Button
                type="button"
                variant="secondary"
                loading={bulkRoll.isPending && bulkRoll.variables?.maxAmountRupees === 1000}
                disabled={!weekStart || bulkRoll.isPending}
                onClick={() => {
                  if (
                    !window.confirm(
                      `Push all unpaid weekly-bank amounts < ₹1000 for week ${weekStart} to next week?`,
                    )
                  ) {
                    return;
                  }
                  bulkRoll.mutate({ weekStart, maxAmountRupees: 1000 });
                }}
              >
                Push &lt; ₹1000 → next week
              </Button>
            )}
            <Button
              type="button"
              variant="secondary"
              onClick={() => setExportOpen(true)}
              disabled={!weekStart}
            >
              <Download className="size-4" />
              Download
            </Button>
          </div>
        </div>

        {summary && (
          <div className="mb-4 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4 lg:grid-cols-6">
            <div>
              <p className="text-xs text-ink-500">Listeners</p>
              <p className="font-medium">{summary.listeners}</p>
            </div>
            <div>
              <p className="text-xs text-ink-500">Unpaid / Paid</p>
              <p className="font-medium">
                {summary.unpaidCount} / {summary.paidCount}
              </p>
            </div>
            <div>
              <p className="text-xs text-ink-500">Call total</p>
              <p className="font-medium">{fmtPaise(summary.totalCallAmountPaise)}</p>
            </div>
            <div>
              <p className="text-xs text-ink-500">Earned time</p>
              <p className="font-medium font-mono text-sm">
                {summary.totalCallDuration || '00:00:00'}
              </p>
            </div>
            <div>
              <p className="text-xs text-ink-500">Total call time</p>
              <p className="font-medium font-mono text-sm">
                {summary.totalCallTotalDuration || summary.totalCallDuration || '00:00:00'}
              </p>
            </div>
            <div>
              <p className="text-xs text-ink-500">Bonus total</p>
              <p className="font-medium">{fmtPaise(summary.totalBonusAmountPaise)}</p>
            </div>
            {summary.totalDailyHourBonusAmountPaise != null && (
              <div>
                <p className="text-xs text-ink-500">Daily bonus total</p>
                <p className="font-medium">{fmtPaise(summary.totalDailyHourBonusAmountPaise)}</p>
              </div>
            )}
            <div>
              <p className="text-xs text-ink-500">Extra total</p>
              <p className="font-medium">{fmtPaise(summary.totalExtraAmountPaise)}</p>
            </div>
            {summary.totalIncentiveAmountPaise != null && (
              <div>
                <p className="text-xs text-ink-500">Incentive total</p>
                <p className="font-medium">{fmtPaise(summary.totalIncentiveAmountPaise)}</p>
              </div>
            )}
            {summary.totalReferralBonusAmountPaise != null && (
              <div>
                <p className="text-xs text-ink-500">Referral bonus total</p>
                <p className="font-medium">{fmtPaise(summary.totalReferralBonusAmountPaise)}</p>
              </div>
            )}
            <div>
              <p className="text-xs text-ink-500">Grand total</p>
              <p className="font-semibold">{fmtPaise(summary.totalAmountPaise)}</p>
            </div>
          </div>
        )}

        {weeksQuery.error && <ErrorState error={weeksQuery.error} onRetry={weeksQuery.refetch} />}
        {error && <ErrorState error={error} onRetry={refetch} />}

        <DataTable columns={columns} rows={rows} loading={isLoading || !weekStart} />
        <Pagination meta={data?.meta} page={table.page} onPageChange={table.setPage} />
      </Card>

      {detail && (
        <WeekDetailModal
          listenerUserId={detail.listenerUserId}
          weekStart={detail.weekStart}
          onClose={() => setDetail(null)}
        />
      )}
      {bulkOpen && (
        <BulkSettleModal
          open={bulkOpen}
          onClose={() => setBulkOpen(false)}
          weekStart={weekStart}
          listenerUserIds={selectedIds}
          onDone={() => setSelected(new Set())}
        />
      )}
      {exportOpen && (
        <DownloadExportModal
          open={exportOpen}
          onClose={() => setExportOpen(false)}
          scope="week"
          filters={exportFilters}
        />
      )}
    </>
  );
}

function HistoryTab() {
  const [detail, setDetail] = useState(null);
  const [exportOpen, setExportOpen] = useState(false);

  const weeksQuery = useQuery({
    queryKey: qk.manualWeeklyWeeks({ count: 5 }),
    queryFn: () => manualWeeklyPayoutsApi.weeks({ count: 5 }),
  });
  const weeks = weeksQuery.data?.weeks || [];

  const table = useTableState({
    weekStart: '',
    from: '',
    to: '',
    search: '',
  });

  const listParams = useMemo(
    () => ({
      ...table.params,
      weekStart: table.filters.weekStart || undefined,
      from: table.filters.from || undefined,
      to: table.filters.to || undefined,
      search: table.filters.search || undefined,
    }),
    [table.params, table.filters],
  );

  const exportFilters = useMemo(
    () => ({
      weekStart: table.filters.weekStart || undefined,
      from: table.filters.from || undefined,
      to: table.filters.to || undefined,
      search: table.filters.search || undefined,
    }),
    [table.filters],
  );

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: qk.manualWeeklyHistory(listParams),
    queryFn: () => manualWeeklyPayoutsApi.history(listParams),
  });

  const columns = [
    {
      key: 'week',
      header: 'Week',
      render: (row) => (
        <span className="text-xs">
          {row.weekStartDate} → {row.weekEndDate}
        </span>
      ),
    },
    {
      key: 'listener',
      header: 'Listener',
      render: (row) => (
        <div className="min-w-0">
          <button
            type="button"
            onClick={() =>
              setDetail({ listenerUserId: row.listenerUserId, weekStart: row.weekStartDate })
            }
            className="truncate text-left text-sm font-medium text-brand-700 hover:underline"
          >
            {row.listener?.displayName || row.listener?.name || shortId(row.listenerUserId)}
          </button>
          <p className="font-mono text-[11px] text-ink-500">{row.listener?.mobile || '—'}</p>
        </div>
      ),
    },
    {
      key: 'bank',
      header: 'Bank (masked)',
      render: (row) => <BankCell bankDetails={row.bankDetails} />,
    },
    {
      key: 'call',
      header: 'Call',
      align: 'right',
      render: (row) => (
        <div className="text-right">
          <p>{fmtPaise(row.callAmountPaise)}</p>
          <p className="font-mono text-[11px] text-ink-500">
            {row.callDuration || '00:00:00'}
          </p>
        </div>
      ),
    },
    {
      key: 'callTimeEarned',
      header: 'Earned time',
      align: 'right',
      render: (row) => (
        <span className="font-mono text-xs text-ink-700" title="Credited CALL earning duration">
          {row.callDuration || '00:00:00'}
        </span>
      ),
    },
    {
      key: 'callTimeTotal',
      header: 'Total call time',
      align: 'right',
      render: (row) => (
        <span className="font-mono text-xs text-ink-700" title="Full connected call duration">
          {row.callTotalDuration || row.callDuration || '00:00:00'}
        </span>
      ),
    },
    {
      key: 'bonus',
      header: 'Bonus',
      align: 'right',
      render: (row) => fmtPaise(row.bonusAmountPaise),
    },
    {
      key: 'dailyBonus',
      header: 'Daily bonus',
      align: 'right',
      render: (row) => fmtPaise(row.dailyHourBonusAmountPaise),
    },
    {
      key: 'extra',
      header: 'Extra',
      align: 'right',
      render: (row) => fmtPaise(row.extraAmountPaise),
    },
    {
      key: 'incentive',
      header: 'Incentive',
      align: 'right',
      render: (row) => fmtPaise(row.incentiveAmountPaise),
    },
    {
      key: 'referralBonus',
      header: 'Referral bonus',
      align: 'right',
      render: (row) => fmtPaise(row.referralBonusAmountPaise),
    },
    {
      key: 'total',
      header: 'Total',
      align: 'right',
      render: (row) => <span className="font-semibold">{fmtPaise(row.totalAmountPaise)}</span>,
    },
    {
      key: 'dailyPaid',
      header: 'Daily paid',
      align: 'right',
      render: (row) =>
        row.dailyPaidAmountPaise ? fmtPaise(row.dailyPaidAmountPaise) : '—',
    },
    {
      key: 'weeklyBank',
      header: 'Weekly bank',
      align: 'right',
      render: (row) =>
        fmtPaise(
          row.weeklyBankPayableAmountPaise != null
            ? row.weeklyBankPayableAmountPaise
            : row.totalAmountPaise,
        ),
    },
    {
      key: 'paidAt',
      header: 'Paid at',
      render: (row) => <span className="text-xs text-ink-600">{fmtDateTime(row.paidAt)}</span>,
    },
    {
      key: 'actions',
      header: '',
      render: (row) => (
        <Button
          size="sm"
          variant="secondary"
          onClick={() =>
            setDetail({ listenerUserId: row.listenerUserId, weekStart: row.weekStartDate })
          }
        >
          View
        </Button>
      ),
    },
  ];

  return (
    <>
      <Card>
        <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
          <FilterBar>
            <Field label="Week">
              <Select
                value={table.filters.weekStart}
                onChange={(e) => table.setFilter('weekStart', e.target.value)}
              >
                <option value="">All weeks</option>
                {weeks.map((w) => (
                  <option key={w.weekStartDate} value={w.weekStartDate}>
                    {w.label}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Paid from">
              <Input
                type="date"
                value={table.filters.from}
                onChange={(e) => table.setFilter('from', e.target.value)}
              />
            </Field>
            <Field label="Paid to">
              <Input
                type="date"
                value={table.filters.to}
                onChange={(e) => table.setFilter('to', e.target.value)}
              />
            </Field>
            <Field label="Search">
              <Input
                name="weekly-payout-history-search"
                autoComplete="off"
                data-1p-ignore="true"
                data-lpignore="true"
                data-form-type="other"
                value={table.filters.search}
                onChange={(e) => table.setFilter('search', e.target.value)}
                placeholder="Name, mobile"
              />
            </Field>
          </FilterBar>
          <Button type="button" variant="secondary" onClick={() => setExportOpen(true)}>
            <Download className="size-4" />
            Download
          </Button>
        </div>

        {error && <ErrorState error={error} onRetry={refetch} />}
        <DataTable columns={columns} rows={data?.data || []} loading={isLoading} />
        <Pagination meta={data?.meta} page={table.page} onPageChange={table.setPage} />
      </Card>

      {detail && (
        <WeekDetailModal
          listenerUserId={detail.listenerUserId}
          weekStart={detail.weekStart}
          onClose={() => setDetail(null)}
        />
      )}
      {exportOpen && (
        <DownloadExportModal
          open={exportOpen}
          onClose={() => setExportOpen(false)}
          scope="history"
          filters={exportFilters}
        />
      )}
    </>
  );
}

export function ManualWeeklyPayoutsPage() {
  const [tab, setTab] = useState('week');

  return (
    <div className="space-y-6">
      <PageHeader
        title="Weekly bank payouts"
        description="Offline weekly settlements (bank transfer). Call + bonus from earnings; add extra; mark paid. Separate from Cashfree payouts."
      />

      <div className="flex gap-2">
        <Button
          variant={tab === 'week' ? 'primary' : 'secondary'}
          onClick={() => setTab('week')}
        >
          Week sheet
        </Button>
        <Button
          variant={tab === 'history' ? 'primary' : 'secondary'}
          onClick={() => setTab('history')}
        >
          Paid history
        </Button>
      </div>

      {tab === 'week' ? <WeekSheetTab /> : <HistoryTab />}
    </div>
  );
}

export default ManualWeeklyPayoutsPage;
