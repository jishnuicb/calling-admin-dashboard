import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Dices } from 'lucide-react';
import { snakeLadderApi } from '../api/endpoints';
import { qk } from '../api/queryKeys';
import { useApiMutation } from '../hooks/useApiMutation';
import { useAuth } from '../auth/AuthContext';
import { P } from '../auth/permissions';
import { DataTable, Pagination } from '../components/DataTable';
import {
  Button,
  Card,
  ErrorState,
  Field,
  Input,
  PageHeader,
  Tabs,
  Toggle,
} from '../components/ui';
import { useTableState } from '../hooks/useTableState';
import { fmtDateTime, fmtNumber, shortId } from '../lib/format';

function SettingsTab() {
  const { can } = useAuth();
  const writable = can(P.SNAKE_LADDER_WRITE);

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: qk.snakeLadderSettings,
    queryFn: () => snakeLadderApi.settings(),
  });

  const [form, setForm] = useState(null);

  useEffect(() => {
    if (!data) return;
    setForm((prev) =>
      prev
        ? prev
        : {
            enabled: Boolean(data.enabled),
            winPoints: data.winPoints ?? 10,
            inviteTimeoutSeconds: data.inviteTimeoutSeconds ?? 60,
            rollRevealMs: data.rollRevealMs ?? 3000,
            turnHandoffMs: data.turnHandoffMs ?? 2000,
          },
    );
  }, [data]);

  const save = useApiMutation({
    mutationFn: (body) => snakeLadderApi.updateSettings(body),
    successMessage: 'Snake & Ladder settings saved',
    invalidate: [['snake-ladder'], ['config']],
    onSuccess: (updated) => {
      setForm({
        enabled: Boolean(updated.enabled),
        winPoints: updated.winPoints ?? 10,
        inviteTimeoutSeconds: updated.inviteTimeoutSeconds ?? 60,
        rollRevealMs: updated.rollRevealMs ?? 3000,
        turnHandoffMs: updated.turnHandoffMs ?? 2000,
      });
    },
  });

  if (isLoading && !form) {
    return <Card className="p-6 text-sm text-ink-500">Loading settings…</Card>;
  }
  if (error && !form) {
    return <ErrorState error={error} onRetry={refetch} />;
  }
  if (!form) return null;

  const set = (key, value) => setForm((prev) => ({ ...prev, [key]: value }));

  return (
    <Card className="space-y-6 p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-ink-900">Game settings</p>
          <p className="text-xs text-ink-500">
            Enablement, win points, invite timeout, and turn pacing (3s reveal + 2s handoff by
            default).
          </p>
        </div>
        <Toggle
          checked={form.enabled}
          disabled={!writable}
          onChange={(v) => set('enabled', v)}
          label={form.enabled ? 'Enabled' : 'Disabled'}
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Field label="Win points" hint="Awarded to the first player to finish (reach 100).">
          <Input
            type="number"
            min={0}
            value={form.winPoints}
            disabled={!writable}
            onChange={(e) => set('winPoints', Number(e.target.value) || 0)}
          />
        </Field>
        <Field label="Invite timeout" hint="Seconds before an unanswered invite expires.">
          <Input
            type="number"
            min={10}
            max={600}
            value={form.inviteTimeoutSeconds}
            disabled={!writable}
            onChange={(e) => set('inviteTimeoutSeconds', Number(e.target.value) || 60)}
          />
        </Field>
        <Field label="Roll reveal (ms)" hint="Delay before showing the dice value.">
          <Input
            type="number"
            min={500}
            max={15000}
            value={form.rollRevealMs}
            disabled={!writable}
            onChange={(e) => set('rollRevealMs', Number(e.target.value) || 3000)}
          />
        </Field>
        <Field label="Turn handoff (ms)" hint="Cooldown after reveal before next roll.">
          <Input
            type="number"
            min={0}
            max={15000}
            value={form.turnHandoffMs}
            disabled={!writable}
            onChange={(e) => set('turnHandoffMs', Number(e.target.value) || 2000)}
          />
        </Field>
      </div>

      {writable && (
        <Button loading={save.isPending} onClick={() => save.mutate(form)}>
          Save settings
        </Button>
      )}
      {save.error && <ErrorState error={save.error} compact />}
    </Card>
  );
}

function WeeklyLeaderboardTab() {
  const table = useTableState({});
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: qk.snakeLadderWeeklyLeaderboard(table.params),
    queryFn: () => snakeLadderApi.weeklyLeaderboard(table.params),
  });

  const columns = [
    {
      key: 'rank',
      header: '#',
      render: (row) => <span className="tabular text-ink-500">{row.rank}</span>,
    },
    {
      key: 'user',
      header: 'User',
      render: (row) => (
        <div>
          <p className="font-medium text-ink-900">{row.name || '—'}</p>
          <p className="font-mono text-[11px] text-ink-500">
            {row.publicId || shortId(row.userId)}
          </p>
        </div>
      ),
    },
    {
      key: 'points',
      header: 'Points',
      align: 'right',
      render: (row) => <span className="tabular font-medium">{fmtNumber(row.totalPoints)}</span>,
    },
    {
      key: 'wins',
      header: 'Wins',
      align: 'right',
      render: (row) => <span className="tabular">{fmtNumber(row.gamesWon)}</span>,
    },
    {
      key: 'time',
      header: 'Finish time (s)',
      align: 'right',
      render: (row) => (
        <span className="tabular text-ink-600">
          {fmtNumber(Math.round((Number(row.totalFinishTimeMs) || 0) / 1000))}
        </span>
      ),
    },
  ];

  return (
    <Card
      title="Weekly leaderboard (IST)"
      description={
        data?.week
          ? `${data.week.weekStartDate} → ${data.week.weekEndDate}. Same points → lower total finish time (seconds) ranks higher.`
          : 'Ranked by win points this IST week; tie-break by minimum total finish time (seconds).'
      }
      bodyClassName=""
    >
      <DataTable
        columns={columns}
        rows={data?.data}
        loading={isLoading}
        error={error}
        onRetry={refetch}
        emptyTitle="No completed games this week"
      />
      <Pagination meta={data?.meta} onPageChange={table.setPage} onLimitChange={table.changeLimit} />
    </Card>
  );
}

function GamesTab() {
  const table = useTableState({});
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: qk.snakeLadderGames(table.params),
    queryFn: () => snakeLadderApi.games(table.params),
  });

  const pairStandings = data?.pairStandings || [];

  const pairColumns = [
    {
      key: 'pair',
      header: 'Pair (caller ↔ listener)',
      render: (row) => (
        <div className="min-w-0">
          <p className="truncate text-sm text-ink-900">
            {row.callerName || shortId(row.callerId)}
            <span className="mx-1.5 text-ink-400">↔</span>
            {row.listenerName || shortId(row.listenerId)}
          </p>
          <p className="truncate font-mono text-[11px] text-ink-500">
            {shortId(row.callerId)} · {shortId(row.listenerId)}
          </p>
        </div>
      ),
    },
    {
      key: 'games',
      header: 'Completed',
      align: 'right',
      render: (row) => <span className="tabular font-medium">{fmtNumber(row.gamesCompleted)}</span>,
    },
    {
      key: 'callerWins',
      header: 'Caller wins',
      align: 'right',
      render: (row) => (
        <div className="text-right">
          <p className="tabular font-medium">{fmtNumber(row.callerWins)}</p>
          <p className="text-[11px] text-ink-500">{fmtNumber(row.callerPoints)} pts</p>
        </div>
      ),
    },
    {
      key: 'listenerWins',
      header: 'Listener wins',
      align: 'right',
      render: (row) => (
        <div className="text-right">
          <p className="tabular font-medium">{fmtNumber(row.listenerWins)}</p>
          <p className="text-[11px] text-ink-500">{fmtNumber(row.listenerPoints)} pts</p>
        </div>
      ),
    },
  ];

  const columns = [
    {
      key: 'id',
      header: 'Game',
      render: (row) => <span className="font-mono text-xs">{shortId(row.id)}</span>,
    },
    {
      key: 'pair',
      header: 'Pair',
      render: (row) => (
        <div className="min-w-0">
          <p className="truncate text-sm text-ink-900">
            {row.callerName || shortId(row.callerId)}
            <span className="mx-1.5 text-ink-400">↔</span>
            {row.listenerName || shortId(row.listenerId)}
          </p>
          <p className="truncate font-mono text-[11px] text-ink-500">
            {shortId(row.callerId)} · {shortId(row.listenerId)}
          </p>
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (row) => <span className="text-xs font-medium">{row.status}</span>,
    },
    {
      key: 'board',
      header: 'Board',
      render: (row) => <span className="tabular text-xs">#{row.boardId}</span>,
    },
    {
      key: 'moves',
      header: 'Moves',
      align: 'right',
      render: (row) => <span className="tabular">{fmtNumber(row.moveCount)}</span>,
    },
    {
      key: 'winner',
      header: 'Winner',
      render: (row) =>
        row.winnerUserId ? (
          <div>
            <p className="text-sm text-ink-900">{row.winnerName || shortId(row.winnerUserId)}</p>
            <p className="font-mono text-[11px] text-ink-500">{shortId(row.winnerUserId)}</p>
            {row.pointsAwarded != null ? (
              <p className="text-[11px] text-ink-500">{fmtNumber(row.pointsAwarded)} pts</p>
            ) : null}
          </div>
        ) : (
          '—'
        ),
    },
    {
      key: 'at',
      header: 'Created',
      render: (row) => <span className="text-xs text-ink-600">{fmtDateTime(row.createdAt)}</span>,
    },
  ];

  return (
    <div className="space-y-4">
      <Card
        title="Pair standings"
        description="Totals for each caller ↔ listener pair (COMPLETED games only). Caller wins vs listener wins."
        bodyClassName=""
      >
        <DataTable
          columns={pairColumns}
          rows={pairStandings}
          loading={isLoading}
          error={error}
          onRetry={refetch}
          emptyTitle="No completed pair games yet"
        />
      </Card>

      <Card title="Recent games" bodyClassName="">
        <DataTable
          columns={columns}
          rows={data?.data}
          loading={isLoading}
          error={error}
          onRetry={refetch}
          emptyTitle="No games yet"
        />
        <Pagination meta={data?.meta} onPageChange={table.setPage} onLimitChange={table.changeLimit} />
      </Card>
    </div>
  );
}

export function SnakeLadderPage() {
  const [tab, setTab] = useState('settings');

  const tabs = [
    { id: 'settings', label: 'Settings' },
    { id: 'weekly', label: 'Weekly leaderboard' },
    { id: 'games', label: 'Games' },
  ];

  return (
    <>
      <PageHeader
        title="Snake & Ladder"
        description="Games → Snake & Ladder. Settings and match history. Shared combined leaderboard (Card + S&L) lives under Games → Card Guess. This weekly tab is S&L-only for ops."
        actions={
          <span className="inline-flex items-center gap-1.5 text-xs text-ink-500">
            <Dices className="size-3.5" />
            Games
          </span>
        }
      />

      <Tabs tabs={tabs} active={tab} onChange={setTab} />

      {tab === 'settings' && <SettingsTab />}
      {tab === 'weekly' && <WeeklyLeaderboardTab />}
      {tab === 'games' && <GamesTab />}
    </>
  );
}
