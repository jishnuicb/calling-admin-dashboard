import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, Pencil, PhoneOff, Plus, Trash2 } from 'lucide-react';
import { callsApi } from '../api/endpoints';
import { qk } from '../api/queryKeys';
import { useApiMutation } from '../hooks/useApiMutation';
import { useAuth } from '../auth/AuthContext';
import { P } from '../auth/permissions';
import { ClippedText } from '../components/ClippedText';
import {
  Badge,
  Button,
  Card,
  DescList,
  ErrorState,
  Field,
  JsonBlock,
  LoadingBlock,
  Modal,
  PageHeader,
  Select,
  StatusBadge,
  Textarea,
} from '../components/ui';
import { fmtDateTime, fmtDateTimeSeconds, fmtDuration, fmtTokens, shortId, titleCase } from '../lib/format';

const LIVE_STATUSES = ['RINGING', 'ACTIVE'];

function TerminateModal({ call, onClose }) {
  const [reason, setReason] = useState('');

  const mutation = useApiMutation({
    // API shapes call as callSessionId (not id) — using call.id sent "undefined" and failed UUID validation.
    mutationFn: () => callsApi.terminate(call.callSessionId || call.id, { reason }),
    successMessage: 'Call terminated',
    invalidate: [['calls'], ['dashboard'], ['wallet']],
    onSuccess: onClose,
  });

  return (
    <Modal
      open
      onClose={onClose}
      title="Force-terminate this call"
      description="Uses the same settlement path as a normal hangup, so the caller is billed only for the elapsed seconds."
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="danger"
            onClick={() => mutation.mutate()}
            loading={mutation.isPending}
            disabled={!reason.trim()}
          >
            Terminate call
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {mutation.error && <ErrorState error={mutation.error} compact />}
        <Field label="Reason" required hint="Recorded on the session and in the audit log.">
          <Textarea
            rows={3}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Abuse reported by the listener mid-call"
          />
        </Field>
        <p className="rounded-lg bg-ink-50 px-3 py-2 text-xs text-ink-600">
          Terminating is idempotent — if the sweep or a participant ends the call first, this
          reports the existing outcome rather than billing twice.
        </p>
      </div>
    </Modal>
  );
}

function RatingEditModal({ callId, rating, onClose }) {
  const isCreate = !rating;
  const [stars, setStars] = useState(rating?.stars || 5);
  const [comment, setComment] = useState(rating?.comment || '');

  const mutation = useApiMutation({
    mutationFn: () =>
      isCreate
        ? callsApi.createRating(callId, { stars, comment })
        : callsApi.updateRating(rating.id, { stars, comment }),
    successMessage: isCreate ? 'Rating added' : 'Rating updated',
    invalidate: [['calls']],
    onSuccess: onClose,
  });

  return (
    <Modal
      open
      onClose={onClose}
      title={isCreate ? 'Add rating' : 'Edit rating'}
      description="Updates the listener average when stars change."
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={() => mutation.mutate()} loading={mutation.isPending}>
            {isCreate ? 'Add rating' : 'Save'}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {mutation.error && <ErrorState error={mutation.error} compact />}
        <Field label="Stars" required>
          <Select value={String(stars)} onChange={(e) => setStars(Number(e.target.value))}>
            {[5, 4, 3, 2, 1].map((n) => (
              <option key={n} value={n}>
                {n} / 5
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Comment">
          <Textarea
            rows={3}
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            maxLength={1000}
            placeholder="Optional comment"
          />
        </Field>
      </div>
    </Modal>
  );
}

function RatingDeleteModal({ rating, onClose }) {
  const mutation = useApiMutation({
    mutationFn: () => callsApi.deleteRating(rating.id),
    successMessage: 'Rating deleted — listener average updated',
    invalidate: [['calls']],
    onSuccess: onClose,
  });

  return (
    <Modal
      open
      onClose={onClose}
      title="Delete rating?"
      description="Removes this rating and adjusts the listener’s average."
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="danger" onClick={() => mutation.mutate()} loading={mutation.isPending}>
            Delete
          </Button>
        </>
      }
    >
      {mutation.error && <ErrorState error={mutation.error} compact />}
      <p className="text-sm text-ink-700">
        {rating.stars}/5
        {rating.comment ? ` — “${rating.comment}”` : ''}
      </p>
    </Modal>
  );
}

export function CallDetailPage() {
  const { id } = useParams();
  const { can } = useAuth();
  const [terminateOpen, setTerminateOpen] = useState(false);
  const [ratingModal, setRatingModal] = useState(null); // 'add' | 'edit' | null
  const [deleteRatingOpen, setDeleteRatingOpen] = useState(false);

  const { data: call, isLoading, error, refetch } = useQuery({
    queryKey: qk.call(id),
    queryFn: () => callsApi.get(id),
    // A live call's consumption moves; poll while it is in flight.
    refetchInterval: (query) =>
      LIVE_STATUSES.includes(query.state.data?.status) ? 5_000 : false,
  });

  if (isLoading) return <LoadingBlock label="Loading call…" />;
  if (error) return <ErrorState error={error} onRetry={refetch} />;

  const isLive = LIVE_STATUSES.includes(call.status);
  const reports = call.reports || [];

  return (
    <>
      <PageHeader
        breadcrumb={
          <Link
            to="/calls"
            className="mb-1.5 inline-flex items-center gap-1 text-xs text-ink-500 hover:text-ink-700"
          >
            <ArrowLeft className="size-3.5" />
            Back to calls
          </Link>
        }
        title="Call session"
        description={call.channelName}
        actions={
          isLive &&
          can(P.CALLS_TERMINATE) && (
            <Button variant="danger" onClick={() => setTerminateOpen(true)}>
              <PhoneOff className="size-4" />
              Force-terminate
            </Button>
          )
        }
      />

      {isLive && (
        <div className="mb-4 flex items-center gap-2.5 rounded-lg border border-sky-200 bg-sky-50 px-4 py-3">
          <span className="size-2 animate-pulse rounded-full bg-sky-500" />
          <p className="text-sm text-sky-900">
            This call is {call.status.toLowerCase()}. Consumption below is a projection from{' '}
            <span className="font-mono text-xs">startedAt</span> and refreshes every 5 seconds. The
            wallet is debited once, at settlement.
          </p>
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-3">
        <Card title="Session" className="lg:col-span-2">
          <DescList
            items={[
              { label: 'Status', value: <StatusBadge status={call.status} /> },
              {
                label: 'Billing method',
                value: call.deferredWalletDebit ? (
                  <Badge tone="info">Deferred debit (settle at end)</Badge>
                ) : (
                  <Badge tone="neutral">Standard (mid-call debit)</Badge>
                ),
              },
              {
                label: 'Agora connect',
                value:
                  call.agoraConnectMode === 'webhook' ? (
                    <Badge tone="info">Webhook — billing after Agora join</Badge>
                  ) : (
                    <Badge tone="neutral">Legacy — billing on accept</Badge>
                  ),
              },
              { label: 'Call type', value: <Badge tone="brand">{call.callType}</Badge> },
              { label: 'Session id', value: call.callSessionId || call.id, mono: true },
              { label: 'Channel', value: call.channelName, mono: true },
              {
                label: 'Rate per second',
                value: `${call.ratePerSecond} tokens/s`,
              },
              {
                label: 'Rate window',
                value: call.rateBilling ? (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge tone={call.rateBilling.currentWindow === 'PEAK' ? 'warning' : 'neutral'}>
                      {call.rateBilling.currentWindow === 'PEAK' ? 'Peak (current)' : 'Normal (current)'}
                    </Badge>
                    {call.rateBilling.crossedPeakBoundary ? (
                      <Badge tone="info">Crossed peak boundary</Badge>
                    ) : null}
                  </div>
                ) : null,
              },
              {
                label: 'Caller balance at start',
                value: call.callerBalanceAtStart != null ? fmtTokens(call.callerBalanceAtStart) : null,
              },
              { label: 'Initiated', value: fmtDateTimeSeconds(call.initiatedAt) },
              { label: 'Ring deadline', value: fmtDateTimeSeconds(call.ringTimeoutAt) },
              {
                label: 'Ring ACK',
                value:
                  call.ringAcked || call.ringAckAt ? (
                    <span className="inline-flex flex-col gap-0.5">
                      <Badge tone="success">acked</Badge>
                      {call.ringAckAt ? (
                        <span className="text-xs text-ink-500">
                          {fmtDateTimeSeconds(call.ringAckAt)}
                        </span>
                      ) : null}
                    </span>
                  ) : call.status === 'RINGING' ? (
                    <Badge tone="warning">waiting</Badge>
                  ) : (
                    <span className="inline-flex flex-col gap-0.5">
                      <Badge tone="neutral">no ring ack</Badge>
                      <span className="text-xs text-ink-500">ws/fcm not confirmed</span>
                    </span>
                  ),
              },
              {
                label: 'Ring time',
                value:
                  call.ringDurationSeconds != null
                    ? fmtDuration(call.ringDurationSeconds)
                    : call.log?.ringDurationSeconds != null
                      ? fmtDuration(call.log.ringDurationSeconds)
                      : null,
              },
              { label: 'Answered', value: fmtDateTimeSeconds(call.answeredAt) },
              {
                label: 'Billing started',
                value: fmtDateTimeSeconds(call.startedAt),
              },
              { label: 'Ended', value: fmtDateTimeSeconds(call.endedAt) },
              { label: 'Last billed', value: fmtDateTimeSeconds(call.lastBilledAt) },
              {
                label: 'End reason',
                value: call.endReason ? (
                  <Badge
                    tone={
                      call.endReason === 'INSUFFICIENT_BALANCE' ||
                      call.endReason === 'BILLING_SAFETY_TERMINATED' ||
                      call.endReason?.includes('NETWORK') ||
                      call.endReason?.includes('AGORA')
                        ? 'warning'
                        : 'neutral'
                    }
                  >
                    {call.endReason === 'CALLER_AGORA_DISCONNECT_TIMEOUT'
                      ? 'server ended — caller left agora'
                      : call.endReason === 'LISTENER_AGORA_DISCONNECT_TIMEOUT'
                        ? 'server ended — listener left agora'
                        : call.endReason.replace(/_/g, ' ').toLowerCase()}
                  </Badge>
                ) : null,
              },
              {
                label: 'Safety end',
                value:
                  call.billingSafetyTerminated ||
                  call.endReason === 'BILLING_SAFETY_TERMINATED' ? (
                    <Badge tone="danger">billing safety watchdog</Badge>
                  ) : (
                    '—'
                  ),
              },
              { label: 'Ended by', value: call.endedByRole },
              {
                label: 'Billing paused',
                value: call.billingPaused ? 'Yes (network grace)' : call.billingPausedAt ? '—' : 'No',
              },
              {
                label: 'Network disconnect',
                value: call.networkDisconnectRole
                  ? `${call.networkDisconnectRole}${
                      call.networkDisconnectedAt
                        ? ` @ ${fmtDateTimeSeconds(call.networkDisconnectedAt)}`
                        : ''
                    }`
                  : null,
              },
              {
                label: 'Grace expires',
                value: fmtDateTimeSeconds(call.networkGraceExpiresAt),
              },
            ]}
          />
        </Card>

        <div className="space-y-4">
          <Card title={isLive ? 'Consumption (live)' : 'Final consumption'}>
            <div className="space-y-3">
              <div>
                <p className="text-xs font-medium text-ink-500">Billable duration</p>
                <p className="mt-0.5 text-2xl font-semibold tabular text-ink-900">
                  {fmtDuration(call.durationSeconds ?? call.elapsedSeconds)}
                </p>
              </div>
              {(call.ringDurationSeconds != null || call.log?.ringDurationSeconds != null) && (
                <div className="border-t border-ink-100 pt-3">
                  <p className="text-xs font-medium text-ink-500">Ring time</p>
                  <p className="mt-0.5 text-lg font-semibold tabular text-ink-800">
                    {fmtDuration(call.ringDurationSeconds ?? call.log?.ringDurationSeconds)}
                  </p>
                  <p className="mt-0.5 text-[11px] text-ink-500">
                    Time ringing before answer, cancel, or miss
                  </p>
                </div>
              )}
              {(call.wallClockDurationSeconds != null ||
                call.billingMismatch?.wallClockSeconds != null) && (
                <div className="border-t border-ink-100 pt-3">
                  <p className="text-xs font-medium text-ink-500">Wall-clock duration</p>
                  <p className="mt-0.5 text-lg font-semibold tabular text-ink-800">
                    {fmtDuration(
                      call.wallClockDurationSeconds ?? call.billingMismatch?.wallClockSeconds,
                    )}
                  </p>
                </div>
              )}
              {(call.pausedBillingSeconds > 0 || call.billingMismatch?.pausedSeconds > 0) && (
                <div className="border-t border-ink-100 pt-3">
                  <p className="text-xs font-medium text-ink-500">Paused (network grace)</p>
                  <p className="mt-0.5 text-lg font-semibold tabular text-ink-800">
                    {fmtDuration(
                      call.pausedBillingSeconds || call.billingMismatch?.pausedSeconds || 0,
                    )}
                  </p>
                </div>
              )}
              <div className="border-t border-ink-100 pt-3">
                <p className="text-xs font-medium text-ink-500">Tokens consumed</p>
                <p className="mt-0.5 text-2xl font-semibold tabular text-ink-900">
                  {fmtTokens(call.tokensConsumedSoFar ?? call.tokensConsumed)}
                </p>
              </div>
              {call.billingMismatch && (
                <div className="border-t border-ink-100 pt-3">
                  <p className="text-xs font-medium text-ink-500">Time / token mismatch</p>
                  <p className="mt-1 text-xs text-ink-600">
                    Wall {call.billingMismatch.wallClockSeconds}s · billable{' '}
                    {call.billingMismatch.billableSeconds}s · paused{' '}
                    {call.billingMismatch.pausedSeconds}s
                    {call.billingMismatch.tokensExpectedIfUnpaused != null && (
                      <>
                        <br />
                        If unpaused: ~{fmtTokens(call.billingMismatch.tokensExpectedIfUnpaused)} ·
                        billed {fmtTokens(call.billingMismatch.tokensBilled)}
                      </>
                    )}
                  </p>
                </div>
              )}
              {call.remainingBalance != null && (
                <div className="border-t border-ink-100 pt-3">
                  <p className="text-xs font-medium text-ink-500">Caller balance now</p>
                  <p className="mt-0.5 text-lg font-semibold tabular text-ink-800">
                    {fmtTokens(call.remainingBalance)}
                  </p>
                </div>
              )}
            </div>
          </Card>

          {call.rateBilling && (
            <Card
              title="Peak / normal rates"
              description="IST peak is 00:00–06:00. Mid-call flips lock the prior segment; one call row stays."
            >
              <div className="space-y-3 text-sm">
                <div className="flex flex-wrap gap-1.5">
                  <Badge tone={call.rateBilling.currentWindow === 'PEAK' ? 'warning' : 'neutral'}>
                    Current: {call.rateBilling.currentWindow}
                  </Badge>
                  {call.rateBilling.crossedPeakBoundary ? (
                    <Badge tone="info">Split across boundary</Badge>
                  ) : (
                    <Badge tone="neutral">Single window</Badge>
                  )}
                </div>

                {call.rateBilling.priorSegment && (
                  <div className="rounded-lg border border-ink-100 bg-ink-50/60 px-3 py-2">
                    <p className="text-xs font-medium text-ink-500">
                      Before flip ({call.rateBilling.priorSegment.windowLabel})
                    </p>
                    <p className="mt-1 text-ink-800">
                      {fmtDuration(call.rateBilling.priorSegment.billableSeconds)}
                      {' · '}
                      {fmtTokens(call.rateBilling.priorSegment.tokensLockedExact)}
                      {call.rateBilling.priorSegment.approxRatePerSecond != null
                        ? ` · ~${call.rateBilling.priorSegment.approxRatePerSecond}/s`
                        : ''}
                    </p>
                    {call.rateBilling.priorSegment.earnPaiseLocked > 0 && (
                      <p className="mt-0.5 text-xs text-ink-500">
                        Listener earn locked:{' '}
                        {(call.rateBilling.priorSegment.earnPaiseLocked / 100).toFixed(2)} ₹
                      </p>
                    )}
                  </div>
                )}

                <div className="rounded-lg border border-ink-100 px-3 py-2">
                  <p className="text-xs font-medium text-ink-500">
                    After flip / current ({call.rateBilling.currentSegment.windowLabel})
                  </p>
                  <p className="mt-1 text-ink-800">
                    {fmtDuration(call.rateBilling.currentSegment.billableSeconds)}
                    {' · '}
                    {call.rateBilling.currentSegment.ratePerSecond}/s
                  </p>
                  {call.rateBilling.listenerEarnPaisePerSecond != null && (
                    <p className="mt-0.5 text-xs text-ink-500">
                      Listener earn: {call.rateBilling.listenerEarnPaisePerSecond} paise/s
                    </p>
                  )}
                </div>
              </div>
            </Card>
          )}

          <Card title="Caller">
            <p className="text-sm font-medium text-ink-900">
              {call.caller?.name || shortId(call.callerId)}
            </p>
            <p className="mt-1 text-xs text-ink-600">
              {call.caller?.lastDeviceModel || '—'}
            </p>
            <p className="font-mono text-[11px] text-ink-500">
              {call.caller?.lastAppVersion || '—'}
            </p>
            <Link
              to={`/users/${call.caller?.id}`}
              className="mt-1.5 block text-xs font-medium text-brand-600 hover:underline"
            >
              Open account
            </Link>
          </Card>

          <Card title="Listener">
            <p className="text-sm font-medium text-ink-900">
              {call.listener?.displayName || call.listener?.name || shortId(call.listenerId)}
            </p>
            <p className="mt-1 text-xs text-ink-600">
              {call.listener?.lastDeviceModel || '—'}
            </p>
            <p className="font-mono text-[11px] text-ink-500">
              {call.listener?.lastAppVersion || '—'}
            </p>
            <Link
              to={`/users/${call.listener?.id}`}
              className="mt-1.5 block text-xs font-medium text-brand-600 hover:underline"
            >
              Open account
            </Link>
          </Card>
        </div>

        {call.log && (
          <Card
            title="Immutable call log"
            description="Written once when the call reached a terminal state. This is what reporting reads."
            className="lg:col-span-3"
          >
            <DescList
              items={[
                { label: 'Billable duration', value: fmtDuration(call.log.durationSeconds) },
                {
                  label: 'Ring time',
                  value:
                    call.log.ringDurationSeconds != null
                      ? fmtDuration(call.log.ringDurationSeconds)
                      : null,
                },
                {
                  label: 'Wall-clock duration',
                  value:
                    call.log.wallClockDurationSeconds != null
                      ? fmtDuration(call.log.wallClockDurationSeconds)
                      : null,
                },
                {
                  label: 'Paused (network)',
                  value:
                    call.log.pausedBillingSeconds > 0
                      ? fmtDuration(call.log.pausedBillingSeconds)
                      : null,
                },
                { label: 'Tokens consumed', value: fmtTokens(call.log.tokensConsumed) },
                { label: 'Status', value: <StatusBadge status={call.log.status || call.log.finalStatus} /> },
                { label: 'Rate applied', value: `${call.log.ratePerSecond ?? call.ratePerSecond}/s` },
                {
                  label: 'Time / token mismatch',
                  value: call.log.billingMismatch
                    ? `Wall ${call.log.billingMismatch.wallClockSeconds}s · billable ${call.log.billingMismatch.billableSeconds}s · paused ${call.log.billingMismatch.pausedSeconds}s`
                    : null,
                },
              ]}
            />
          </Card>
        )}

        <Card
          title="Caller rating"
          description={
            call.rating
              ? 'Caller rated this listener after the call.'
              : 'No rating submitted for this call yet.'
          }
          className="lg:col-span-3"
          actions={
            can(P.CALLS_TERMINATE) ? (
              call.rating ? (
                <div className="flex items-center gap-2">
                  <Button variant="secondary" size="sm" onClick={() => setRatingModal('edit')}>
                    <Pencil className="size-3.5" />
                    Edit
                  </Button>
                  <Button variant="danger" size="sm" onClick={() => setDeleteRatingOpen(true)}>
                    <Trash2 className="size-3.5" />
                    Delete
                  </Button>
                </div>
              ) : (
                <Button size="sm" onClick={() => setRatingModal('add')}>
                  <Plus className="size-3.5" />
                  Add rating
                </Button>
              )
            ) : null
          }
        >
          {!call.rating ? (
            <p className="text-sm text-ink-500">—</p>
          ) : (
            <DescList
              items={[
                {
                  label: 'Stars',
                  value: (
                    <span className="font-semibold tabular text-ink-900">
                      {call.rating.stars} / 5
                    </span>
                  ),
                },
                {
                  label: 'Tags',
                  value:
                    Array.isArray(call.rating.feedbackTags) && call.rating.feedbackTags.length
                      ? (
                          <div className="flex flex-wrap gap-1.5">
                            {call.rating.feedbackTags.map((tag) => (
                              <Badge key={tag} tone="neutral">
                                {titleCase(String(tag).replace(/_/g, ' '))}
                              </Badge>
                            ))}
                          </div>
                        )
                      : '—',
                },
                {
                  label: 'Comment',
                  value: call.rating.comment ? (
                    <ClippedText
                      text={call.rating.comment}
                      className="text-sm text-ink-700"
                      title="Rating comment"
                    />
                  ) : (
                    '—'
                  ),
                  full: Boolean(call.rating.comment),
                },
                {
                  label: 'Rated at',
                  value: fmtDateTime(call.rating.createdAt),
                },
              ]}
            />
          )}
        </Card>

        <Card
          title="User reports"
          description={
            reports.length
              ? 'Filed by the caller and/or listener from call history.'
              : 'No reports have been filed for this call yet.'
          }
          className="lg:col-span-3"
        >
          {reports.length === 0 ? (
            <p className="text-sm text-ink-500">—</p>
          ) : (
            <ul className="divide-y divide-ink-100">
              {reports.map((report) => (
                <li key={report.id} className="flex flex-wrap items-start justify-between gap-3 py-3 first:pt-0 last:pb-0">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-medium text-ink-900">{titleCase(report.reason)}</p>
                      <StatusBadge status={report.status} />
                      {report.reporterRole && (
                        <Badge tone="neutral">{titleCase(report.reporterRole)} reported</Badge>
                      )}
                    </div>
                    <p className="mt-1 text-xs text-ink-500">
                      {report.reporter?.name || shortId(report.reporterId)}
                      {' → '}
                      {report.reportedUser?.name || shortId(report.reportedUserId)}
                      {' · '}
                      {fmtDateTime(report.createdAt)}
                    </p>
                    {report.description ? (
                      <div className="mt-1">
                        <ClippedText
                          text={report.description}
                          className="text-xs text-ink-600"
                          title={titleCase(report.reason)}
                        />
                      </div>
                    ) : null}
                  </div>
                  <Link
                    to={`/moderation/${report.id}`}
                    className="shrink-0 text-xs font-medium text-brand-600 hover:underline"
                  >
                    Open report
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>

        {call.mediaMetadata && (
          <Card
            title="Media metadata"
            description="Phase 2 extension point — nullable JSON, unused for voice calls."
            className="lg:col-span-3"
          >
            <JsonBlock value={call.mediaMetadata} />
          </Card>
        )}
      </div>

      {terminateOpen && <TerminateModal call={call} onClose={() => setTerminateOpen(false)} />}
      {ratingModal && (
        <RatingEditModal
          callId={call.callSessionId || call.id || id}
          rating={ratingModal === 'edit' ? call.rating : null}
          onClose={() => setRatingModal(null)}
        />
      )}
      {deleteRatingOpen && call.rating && (
        <RatingDeleteModal rating={call.rating} onClose={() => setDeleteRatingOpen(false)} />
      )}
    </>
  );
}
