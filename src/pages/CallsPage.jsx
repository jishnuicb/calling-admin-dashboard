import { useNavigate, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Download, PhoneCall } from 'lucide-react';
import { callsApi } from '../api/endpoints';
import { qk } from '../api/queryKeys';
import { ClippedText } from '../components/ClippedText';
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
import { fmtDateTime, fmtDuration, fmtTokens, shortId } from '../lib/format';

const CALL_STATUSES = [
  'RINGING',
  'ACTIVE',
  'ENDED',
  'MISSED',
  'REJECTED',
  'CANCELLED',
  'TERMINATED',
  'FAILED',
];

export function CallsPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const [searchParams] = useSearchParams();

  const table = useTableState({
    status: searchParams.get('status') || '',
    search: '',
    callerId: '',
    listenerId: '',
    from: '',
    to: '',
  });

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: qk.calls(table.params),
    queryFn: () => callsApi.list(table.params),
    // In-progress calls change second to second.
    refetchInterval: table.filters.status === 'ACTIVE' ? 10_000 : false,
  });

  const exportCsv = async () => {
    try {
      await callsApi.downloadReport({ from: table.filters.from, to: table.filters.to });
      toast.success('Call report downloaded');
    } catch (err) {
      toast.error(err);
    }
  };

  const columns = [
    {
      key: 'participants',
      header: 'Participants',
      render: (row) => (
        <div className="min-w-0">
          <p className="truncate text-sm text-ink-900">
            {row.caller?.name || shortId(row.callerId)}
            <span className="mx-1.5 text-ink-400">→</span>
            {row.listener?.displayName || row.listener?.name || shortId(row.listenerId)}
          </p>
          <p className="truncate font-mono text-[11px] text-ink-500">{row.channelName}</p>
        </div>
      ),
    },
    {
      key: 'callerDevice',
      header: 'Caller device',
      render: (row) => (
        <div className="min-w-0 text-xs text-ink-600">
          <p className="truncate">{row.caller?.lastDeviceModel || '—'}</p>
          <p className="truncate font-mono text-[11px] text-ink-500">
            {row.caller?.lastAppVersion || '—'}
          </p>
        </div>
      ),
    },
    {
      key: 'listenerDevice',
      header: 'Listener device',
      render: (row) => (
        <div className="min-w-0 text-xs text-ink-600">
          <p className="truncate">{row.listener?.lastDeviceModel || '—'}</p>
          <p className="truncate font-mono text-[11px] text-ink-500">
            {row.listener?.lastAppVersion || '—'}
          </p>
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (row) => {
        const noRingAck =
          row.status !== 'RINGING' && !(row.ringAcked === true || row.ringAckAt);
        return (
          <div className="min-w-0">
            <StatusBadge status={row.status} />
            {noRingAck ? (
              <p className="mt-0.5 text-[11px] text-ink-500">(no ring ack)</p>
            ) : null}
          </div>
        );
      },
    },
    {
      key: 'billingMethod',
      header: 'Method',
      render: (row) =>
        row.deferredWalletDebit ? (
          <Badge tone="info">deferred</Badge>
        ) : (
          <Badge tone="neutral">standard</Badge>
        ),
    },
    {
      key: 'mediaProvider',
      header: 'Media',
      render: (row) =>
        row.mediaProvider === 'livekit' ? (
          <Badge tone="info">LiveKit</Badge>
        ) : (
          <Badge tone="neutral">Agora</Badge>
        ),
    },
    {
      key: 'ringAck',
      header: 'Ring ACK',
      render: (row) => {
        if (row.ringAcked === true || row.ringAckAt) {
          return (
            <div className="min-w-0">
              <Badge tone="success">acked</Badge>
              {row.ringAckAt ? (
                <p className="mt-0.5 text-[11px] text-ink-500">{fmtDateTime(row.ringAckAt)}</p>
              ) : null}
            </div>
          );
        }
        if (row.status === 'RINGING') {
          return <Badge tone="warning">waiting</Badge>;
        }
        // Websocket/FCM ring never ACKed — device did not confirm incoming ring.
        return (
          <div className="min-w-0">
            <Badge tone="neutral">no ring ack</Badge>
            <p className="mt-0.5 text-[11px] text-ink-500">ws/fcm</p>
          </div>
        );
      },
    },
    {
      key: 'rating',
      header: 'Rating',
      render: (row) => {
        const rating = row.rating;
        if (!rating) return <span className="text-ink-400">—</span>;
        return (
          <div className="min-w-0 max-w-[12rem]">
            <p className="text-sm font-semibold tabular text-ink-900">{rating.stars}/5</p>
            {rating.comment ? (
              <div className="mt-0.5">
                <ClippedText
                  text={rating.comment}
                  max={60}
                  className="text-[11px] text-ink-500"
                  title="Rating comment"
                />
              </div>
            ) : null}
          </div>
        );
      },
    },
    {
      key: 'duration',
      header: 'Duration',
      align: 'right',
      render: (row) => {
        const billable = row.durationSeconds;
        const total =
          row.wallClockDurationSeconds != null ? row.wallClockDurationSeconds : null;
        return (
          <div className="text-right text-xs">
            <p className="font-medium text-ink-800">{fmtDuration(billable)}</p>
            <p className="text-[11px] text-ink-500">earned/billable</p>
            {total != null && total !== billable ? (
              <>
                <p className="mt-0.5 font-medium text-ink-700">{fmtDuration(total)}</p>
                <p className="text-[11px] text-ink-500">total call</p>
              </>
            ) : null}
          </div>
        );
      },
    },
    {
      key: 'ringDuration',
      header: 'Ring time',
      align: 'right',
      render: (row) =>
        row.ringDurationSeconds != null ? (
          fmtDuration(row.ringDurationSeconds)
        ) : (
          <span className="text-ink-400">—</span>
        ),
    },
    {
      key: 'tokens',
      header: 'Tokens',
      align: 'right',
      render: (row) => (
        <span className="font-medium text-ink-800">{fmtTokens(row.tokensConsumed)}</span>
      ),
    },
    {
      key: 'rate',
      header: 'Rate',
      align: 'right',
      render: (row) => {
        const rb = row.rateBilling;
        const crossed = Boolean(rb?.crossedPeakBoundary);
        const windowLabel = rb?.currentWindow || null;
        return (
          <div className="flex flex-col items-end gap-0.5">
            <span className="text-xs text-ink-600">{row.ratePerSecond}/s</span>
            {crossed ? (
              <Badge tone="warning">peak split</Badge>
            ) : windowLabel === 'PEAK' ? (
              <span className="text-[11px] text-amber-700">peak</span>
            ) : null}
          </div>
        );
      },
    },
    {
      key: 'endReason',
      header: 'End reason',
      render: (row) =>
        row.endReason ? (
          <Badge
            tone={
              row.endReason === 'INSUFFICIENT_BALANCE' ||
              row.endReason === 'BILLING_SAFETY_TERMINATED' ||
              String(row.endReason).includes('NETWORK') ||
              String(row.endReason).includes('AGORA')
                ? 'warning'
                : 'neutral'
            }
          >
            {row.endReason === 'CALLER_AGORA_DISCONNECT_TIMEOUT'
              ? 'server ended — caller left media channel'
              : row.endReason === 'LISTENER_AGORA_DISCONNECT_TIMEOUT'
                ? 'server ended — listener left media channel'
                : row.endReason.replace(/_/g, ' ').toLowerCase()}
          </Badge>
        ) : (
          <span className="text-ink-400">—</span>
        ),
    },
    {
      key: 'billingSafetyTerminated',
      header: 'Safety end',
      render: (row) =>
        row.billingSafetyTerminated || row.endReason === 'BILLING_SAFETY_TERMINATED' ? (
          <Badge tone="danger">billing safety</Badge>
        ) : (
          <span className="text-ink-400">—</span>
        ),
    },
    {
      key: 'listenerReport',
      header: 'Listener report',
      render: (row) => {
        const report = row.listenerReportAgainstCaller;
        if (!report) return <span className="text-ink-400">—</span>;
        const reason = String(report.reason || '')
          .replace(/_/g, ' ')
          .toLowerCase();
        return (
          <div className="min-w-0 max-w-[11rem]">
            <Badge tone="warning">{reason || 'reported'}</Badge>
            {report.description ? (
              <div className="mt-1">
                <ClippedText
                  text={report.description}
                  max={60}
                  className="text-[11px] text-ink-500"
                  title={reason || 'Report description'}
                />
              </div>
            ) : null}
          </div>
        );
      },
    },
    {
      key: 'initiatedAt',
      header: 'Started',
      render: (row) => (
        <span className="text-xs text-ink-600">{fmtDateTime(row.initiatedAt)}</span>
      ),
    },
  ];

  return (
    <>
      <PageHeader
        title="Calls"
        description="Every call session. Billing is elapsed seconds × the rate snapshotted at initiate, settled once when the call ends. Ring ACK = listener confirmed the ring (socket/HTTP); missing ACK is marked on Status and Ring ACK."
        actions={
          <Button variant="secondary" onClick={exportCsv}>
            <Download className="size-4" />
            Export CSV
          </Button>
        }
      />

      <Card bodyClassName="">
        <FilterBar onReset={table.isFiltered ? table.reset : undefined}>
          <Field label="Search" className="w-full sm:w-52">
            <SearchInput
              value={table.filters.search}
              onChange={(v) => table.setFilter('search', v)}
              placeholder="Channel or session id"
            />
          </Field>

          <Field label="Status" className="w-40">
            <Select
              value={table.filters.status}
              onChange={(e) => table.setFilter('status', e.target.value)}
            >
              <option value="">All</option>
              {CALL_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s.toLowerCase()}
                </option>
              ))}
            </Select>
          </Field>

          <Field label="Caller id" className="w-40">
            <SearchInput
              value={table.filters.callerId}
              onChange={(v) => table.setFilter('callerId', v)}
              placeholder="UUID"
            />
          </Field>

          <Field label="Listener id" className="w-40">
            <SearchInput
              value={table.filters.listenerId}
              onChange={(v) => table.setFilter('listenerId', v)}
              placeholder="UUID"
            />
          </Field>

          <Field label="From" className="w-36">
            <Input
              type="date"
              value={table.filters.from}
              onChange={(e) => table.setFilter('from', e.target.value)}
            />
          </Field>
          <Field label="To" className="w-36">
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
          onRowClick={(row) => 
            navigate(`/calls/${row.callSessionId}`)}
          emptyIcon={PhoneCall}
          emptyTitle="No calls match these filters"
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
