import { useQuery } from '@tanstack/react-query';
import { Trophy, Calendar } from 'lucide-react';
import { listenersApi } from '../api/endpoints';
import { qk } from '../api/queryKeys';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  LoadingBlock,
  PageHeader,
} from '../components/ui';
import { fmtDateTime } from '../lib/format';

function Board({ title, subtitle, rows, named }) {
  return (
    <Card title={title} description={subtitle}>
      {!rows.length ? (
        <EmptyState
          icon={Trophy}
          title="No earnings in this window"
          description="Current week: CALL + daily-hour bonus. Previous week: CALL + weekly or daily bonus (one only). Incentives excluded."
        />
      ) : (
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-ink-200 text-left text-sm">
            <thead className="bg-ink-50 text-xs font-semibold text-ink-600">
              <tr>
                <th className="px-4 py-3">Rank</th>
                {named ? <th className="px-4 py-3">Listener</th> : null}
                <th className="px-4 py-3 text-right">Amount (₹)</th>
                <th className="px-4 py-3 text-right">Paise</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-ink-100 bg-white">
              {rows.map((row) => (
                <tr key={`${row.rank}-${row.name || row.amountPaise}`} className="hover:bg-ink-50/60">
                  <td className="px-4 py-3">
                    <Badge tone={row.rank <= 3 ? 'warning' : 'neutral'}>#{row.rank}</Badge>
                  </td>
                  {named ? (
                    <td className="px-4 py-3 font-medium text-ink-900">{row.name || '—'}</td>
                  ) : null}
                  <td className="px-4 py-3 text-right font-semibold tabular text-ink-900">
                    ₹{Number(row.amountRupees || 0).toLocaleString('en-IN')}
                  </td>
                  <td className="px-4 py-3 text-right font-mono text-xs text-ink-500">
                    {row.amountPaise}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}

export function TopEarnersPage() {
  const { data, isLoading, error, refetch, isFetching } = useQuery({
    queryKey: qk.topEarners,
    queryFn: () => listenersApi.topEarners(),
  });

  if (isLoading) return <LoadingBlock label="Loading top earners…" />;
  if (error) return <ErrorState error={error} onRetry={refetch} />;

  const current = data?.today;
  const previous = data?.previous;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Top earners"
        description="IST weeks. Current week (Mon → now): CALL + daily-hour bonus (no weekly). Previous week (Mon–Sun): CALL + weekly or daily bonus (one only; not both; not incentives)."
        actions={
          <Button variant="secondary" onClick={() => refetch()} loading={isFetching}>
            Refresh
          </Button>
        }
      />

      <div className="flex flex-wrap items-center gap-2 text-xs text-ink-500">
        <Calendar className="size-3.5" />
        Timezone: <span className="font-medium text-ink-800">{data?.timezone || 'Asia/Kolkata'}</span>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Board
          title="Current week"
          subtitle={
            current
              ? `Week of ${current.date} · ${fmtDateTime(current.from)} → ${fmtDateTime(current.to)}`
              : '—'
          }
          rows={current?.data || []}
          named
        />
        <Board
          title="Previous week"
          subtitle={
            previous
              ? `Week of ${previous.date} · ${fmtDateTime(previous.from)} → ${fmtDateTime(previous.to)}`
              : '—'
          }
          rows={previous?.data || []}
          named
        />
      </div>
    </div>
  );
}

export default TopEarnersPage;
