import { useNavigate, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ChevronRight, CreditCard, Download } from 'lucide-react';
import { paymentsApi } from '../api/endpoints';
import { qk } from '../api/queryKeys';
import { DataTable, FilterBar, Pagination } from '../components/DataTable';
import {
  Badge,
  Button,
  Card,
  Field,
  Input,
  PageHeader,
  SearchInput,
  Select,
  StatusBadge,
} from '../components/ui';
import { useToast } from '../components/ui/Toast';
import { useTableState } from '../hooks/useTableState';
import { fmtDateTime, fmtMoney, fmtNumber, fmtTokens, shortId } from '../lib/format';

export function PaymentsPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const [searchParams] = useSearchParams();

  const table = useTableState({
    status: searchParams.get('status') || '',
    gateway: searchParams.get('gateway') || '',
    search: '',
    userId: '',
    from: '',
    to: '',
  });

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: qk.payments(table.params),
    queryFn: () => paymentsApi.list(table.params),
  });

  const exportCsv = async () => {
    try {
      await paymentsApi.downloadReport({ from: table.filters.from, to: table.filters.to });
      toast.success('Payment report downloaded');
    } catch (err) {
      toast.error(err);
    }
  };

  const columns = [
    {
      key: 'ref',
      header: 'Reference',
      render: (row) => (
        <div className="min-w-0">
          <p className="truncate font-mono text-xs font-medium text-ink-900">
            {row.transactionRef}
          </p>
          <p className="truncate font-mono text-[11px] text-ink-500" title={row.cfOrderId}>
            {row.cfOrderId ? `CF ${shortId(row.cfOrderId)}` : 'no Cashfree order yet'}
          </p>
        </div>
      ),
    },
    { key: 'status', header: 'Status', render: (row) => <StatusBadge status={row.status} /> },
    {
      key: 'amount',
      header: 'Amount',
      align: 'right',
      render: (row) => (
        <div>
          <p className="font-medium text-ink-900">{fmtMoney(row.amount, row.currency)}</p>
          {row.refundAmount > 0 && (
            <p className="text-[11px] text-amber-600">
              −{fmtMoney(row.refundAmount, row.currency)} refunded
            </p>
          )}
        </div>
      ),
    },
    {
      key: 'tokens',
      header: 'Tokens',
      align: 'right',
      render: (row) => {
        const pkgBonus = Number(row.bonusTokens) || 0;
        const firstBonus = Number(row.firstPaymentBonusTokens) || 0;
        return (
          <div>
            <p className="text-ink-800">{fmtTokens(row.tokens)}</p>
            {pkgBonus > 0 && (
              <p className="text-[11px] text-ink-500">+{fmtTokens(pkgBonus)} bonus</p>
            )}
            {firstBonus > 0 && (
              <p className="text-[11px] text-ink-500">+{fmtTokens(firstBonus)} first</p>
            )}
          </div>
        );
      },
    },
    {
      key: 'credited',
      header: 'Wallet',
      render: (row) =>
        row.walletCredited ? (
          <span className="text-xs text-emerald-700" title={fmtDateTime(row.creditedAt)}>
            Credited
          </span>
        ) : (
          <span className="text-xs text-ink-400">Not credited</span>
        ),
    },
    {
      key: 'user',
      header: 'User',
      render: (row) => (
        <span className="truncate text-xs text-ink-600">
          {row.user?.name || shortId(row.userId)}
        </span>
      ),
    },
    {
      key: 'gateway',
      header: 'Gateway',
      render: (row) =>
        row.gateway === 'ADMIN_RAZORPAY_QR' ? (
          <Badge tone="brand">Admin Razorpay QR</Badge>
        ) : (
          <span className="text-xs font-medium text-ink-700">{row.gateway || '—'}</span>
        ),
    },
    {
      key: 'method',
      header: 'Method',
      render: (row) => <span className="text-xs text-ink-600">{row.paymentMethod || '—'}</span>,
    },
    {
      key: 'failureReason',
      header: 'Failure reason',
      render: (row) =>
        row.failureReason ? (
          <span
            className="line-clamp-2 max-w-[14rem] text-xs text-rose-700"
            title={row.failureReason}
          >
            {row.failureReason}
          </span>
        ) : row.status === 'FAILED' || row.status === 'CANCELLED' ? (
          <span className="text-xs text-ink-400">No reason stored</span>
        ) : (
          <span className="text-xs text-ink-400">—</span>
        ),
    },
    {
      key: 'createdAt',
      header: 'Created',
      render: (row) => <span className="text-xs text-ink-600">{fmtDateTime(row.createdAt)}</span>,
    },
  ];

  return (
    <>
      <PageHeader
        title="Payments"
        description="Cashfree transactions. A wallet is credited only after a signature-verified webhook, so a payment without a credited timestamp never moved tokens."
        actions={
          <>
            <Button
              variant="secondary"
              disabled={!data?.meta?.hasNextPage && (data?.meta?.page || 1) >= (data?.meta?.totalPages || 1)}
              onClick={() => table.setPage((data?.meta?.page || table.page || 1) + 1)}
            >
              Next
              <ChevronRight className="size-4" />
            </Button>
            <Button variant="secondary" onClick={exportCsv}>
              <Download className="size-4" />
              Export CSV
            </Button>
          </>
        }
      />

      {data?.summary && (
        <div className="mb-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <div className="rounded-xl border border-ink-200 bg-white p-4 shadow-sm">
            <p className="text-xs font-medium text-ink-500">Total payments</p>
            <p className="mt-1 text-xl font-semibold tabular text-ink-900">
              {fmtNumber(data.summary.totalPayments || 0)}
            </p>
            <p className="mt-0.5 text-[11px] text-ink-400">
              {data.summary.timezone || 'Asia/Kolkata'} date filter
            </p>
          </div>
          <div className="rounded-xl border border-ink-200 bg-white p-4 shadow-sm">
            <p className="text-xs font-medium text-ink-500">Failed payments</p>
            <p className="mt-1 text-xl font-semibold tabular text-rose-700">
              {fmtNumber(data.summary.failedPayments || 0)}
            </p>
          </div>
          <div className="rounded-xl border border-ink-200 bg-white p-4 shadow-sm">
            <p className="text-xs font-medium text-ink-500">Successful revenue</p>
            <p className="mt-1 truncate text-xl font-semibold tabular text-ink-900">
              {fmtMoney(data.summary.successfulRevenue || 0)}
            </p>
          </div>
          <div className="rounded-xl border border-ink-200 bg-white p-4 shadow-sm">
            <p className="text-xs font-medium text-ink-500">Successful tokens</p>
            <p className="mt-1 text-xl font-semibold tabular text-ink-900">
              {fmtTokens(data.summary.successfulTokensSold || 0)}
            </p>
          </div>
        </div>
      )}

      <Card bodyClassName="">
        <FilterBar onReset={table.isFiltered ? table.reset : undefined}>
          <Field label="Search" className="w-full sm:w-56">
            <SearchInput
              value={table.filters.search}
              onChange={(v) => table.setFilter('search', v)}
              placeholder="Reference or Cashfree id"
            />
          </Field>

          <Field label="Status" className="w-44">
            <Select
              value={table.filters.status}
              onChange={(e) => table.setFilter('status', e.target.value)}
            >
              <option value="">All</option>
              {[
                'CREATED',
                'PENDING',
                'SUCCESS',
                'FAILED',
                'CANCELLED',
                'REFUND_PENDING',
                'REFUNDED',
                'PARTIALLY_REFUNDED',
              ].map((s) => (
                <option key={s} value={s}>
                  {s.replace(/_/g, ' ')}
                </option>
              ))}
            </Select>
          </Field>

          <Field label="Gateway" className="w-48">
            <Select
              value={table.filters.gateway}
              onChange={(e) => table.setFilter('gateway', e.target.value)}
            >
              <option value="">All</option>
              {[
                'CASHFREE',
                'PAYGLOCAL',
                'RAZORPAY',
                'RAZORPAY_QR',
                'ADMIN_RAZORPAY_QR',
                'APPLE_IAP',
              ].map((g) => (
                <option key={g} value={g}>
                  {g === 'ADMIN_RAZORPAY_QR' ? 'Admin Razorpay QR' : g.replace(/_/g, ' ')}
                </option>
              ))}
            </Select>
          </Field>

          <Field label="User id" className="w-44">
            <SearchInput
              value={table.filters.userId}
              onChange={(v) => table.setFilter('userId', v)}
              placeholder="UUID"
            />
          </Field>

          <Field label="From (IST)" className="w-36">
            <Input
              type="date"
              value={table.filters.from}
              onChange={(e) => table.setFilter('from', e.target.value)}
            />
          </Field>
          <Field label="To (IST)" className="w-36">
            <Input
              type="date"
              value={table.filters.to}
              onChange={(e) => table.setFilter('to', e.target.value)}
            />
          </Field>
        </FilterBar>

        <DataTable
          columns={columns}
          rows={data?.data}
          loading={isLoading}
          error={error}
          onRetry={refetch}
          onRowClick={(row) => navigate(`/payments/${row.id}`)}
          emptyIcon={CreditCard}
          emptyTitle="No payments match these filters"
        />

        <Pagination
          meta={data?.meta}
          onPageChange={table.setPage}
          onLimitChange={table.changeLimit}
        />
      </Card>
    </>
  );
}
