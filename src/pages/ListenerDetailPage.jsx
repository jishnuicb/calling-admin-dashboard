import { useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  Banknote,
  Check,
  Clock,
  Eye,
  EyeOff,
  PauseCircle,
  Pencil,
  PlayCircle,
  RefreshCw,
  ShieldCheck,
  StickyNote,
  Star,
  Bell,
  WifiOff,
  X,
} from 'lucide-react';
import {
  bonusesApi,
  earningsApi,
  languagesApi,
  listenersApi,
  payoutsApi,
  securityApi,
} from '../api/endpoints';
import { qk } from '../api/queryKeys';
import { useApiMutation } from '../hooks/useApiMutation';
import { useAuth } from '../auth/AuthContext';
import { P } from '../auth/permissions';
import { SendNotificationModal } from '../components/SendNotificationModal';
import {
  Badge,
  Button,
  Card,
  Checkbox,
  DescList,
  ErrorState,
  Field,
  Input,
  LoadingBlock,
  Modal,
  PageHeader,
  StatusBadge,
  Textarea,
  Toggle,
} from '../components/ui';
import {
  fmtDate,
  fmtDateTime,
  fmtDateTimeSeconds,
  fmtPaise,
  fmtRelative,
  titleCase,
} from '../lib/format';

function ActivityBonusPreferenceCard({ application }) {
  const userId = application?.userId;
  const embedded = application?.activityBonusPreference || null;
  const statusQuery = useQuery({
    queryKey: ['listener-bonus-preference', userId],
    queryFn: () => bonusesApi.preferenceChanges({ listenerUserId: userId, limit: 25 }),
    enabled: Boolean(userId) && !embedded?.history,
  });

  const status = embedded?.status || null;
  const preference =
    status?.preference || application?.bonusPreference || null;
  const effective =
    status?.effectivePreference || preference || null;
  const history = embedded?.history || statusQuery.data?.data || [];
  const week = embedded?.currentWeekAwards || null;
  const recentWeekly = embedded?.recentWeeklyAwards || [];

  return (
    <Card
      title="Activity bonus preference"
      description="WEEKLY talk-time ladder or DAILY hour ladder — only one track credits per ISO week (Mon–Sun IST)."
      className="lg:col-span-3"
    >
      <DescList
        items={[
          {
            label: 'Stored preference',
            value: preference ? (
              <Badge tone={preference === 'DAILY' ? 'warning' : 'brand'}>{preference}</Badge>
            ) : (
              <span className="text-ink-500">Not set</span>
            ),
          },
          {
            label: 'Effective track',
            value: effective ? (
              <Badge tone={effective === 'DAILY' ? 'warning' : 'brand'}>{effective}</Badge>
            ) : (
              <span className="text-ink-500">None (must select)</span>
            ),
          },
          {
            label: 'Source',
            value: status?.preferenceSource || application?.bonusPreferenceSource || '—',
          },
          {
            label: 'Set at',
            value: fmtDateTime(
              status?.preferenceSetAt || application?.bonusPreferenceSetAt,
            ),
          },
          {
            label: 'Must select',
            value: status?.mustSelect ? 'Yes — new approval after Friday default' : 'No',
          },
          {
            label: 'Can change',
            value: status?.canChange
              ? 'Yes (Monday IST)'
              : status?.changeBlockedReason
                ? `Blocked: ${status.changeBlockedReason}`
                : status?.canSelectFirst
                  ? 'First selection open'
                  : 'No',
          },
          {
            label: 'First-selection deadline',
            value: status?.firstSelectionDeadlineAt
              ? fmtDateTime(status.firstSelectionDeadlineAt)
              : '—',
          },
          {
            label: 'This week (IST)',
            value: week
              ? `${week.weekStartIst || '—'} → ${week.weekEndIst || '—'}`
              : status?.currentWeek
                ? `${status.currentWeek.weekStartIst} → ${status.currentWeek.weekEndIst}`
                : '—',
            full: true,
          },
        ].filter(Boolean)}
      />

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <div>
          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-ink-500">
            This week — daily awards
          </p>
          {(week?.daily || []).length ? (
            <ul className="space-y-1.5 text-sm">
              {week.daily.map((a) => (
                <li
                  key={a.id}
                  className="flex items-center justify-between gap-2 rounded-lg border border-ink-100 px-3 py-2"
                >
                  <span className="text-ink-700">
                    {a.day} · {a.tierHours}h tier
                  </span>
                  <span className="tabular font-medium text-ink-900">
                    ₹{a.amountInr ?? Math.round((a.amountPaise || 0) / 100)}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-xs text-ink-500">No daily hour awards this week.</p>
          )}
        </div>
        <div>
          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-ink-500">
            This week — weekly awards
          </p>
          {(week?.weekly || []).length ? (
            <ul className="space-y-1.5 text-sm">
              {week.weekly.map((a) => (
                <li
                  key={a.id}
                  className="flex items-center justify-between gap-2 rounded-lg border border-ink-100 px-3 py-2"
                >
                  <span className="text-ink-700">{a.qualifyingMinutes} min</span>
                  <span className="tabular font-medium text-ink-900">
                    {fmtPaise(a.amountPaise)}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-xs text-ink-500">No weekly ladder award for this week yet.</p>
          )}
          {recentWeekly.length > 0 && (
            <div className="mt-3">
              <p className="mb-1.5 text-[11px] font-medium text-ink-500">Recent weekly awards</p>
              <ul className="space-y-1 text-xs text-ink-600">
                {recentWeekly.slice(0, 5).map((a) => (
                  <li key={a.id} className="flex justify-between gap-2">
                    <span>{fmtDateTime(a.createdAt)}</span>
                    <span className="tabular">{fmtPaise(a.amountPaise)}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>

      <div className="mt-4 border-t border-ink-100 pt-4">
        <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-ink-500">
          Preference history
        </p>
        {statusQuery.isLoading && !embedded ? (
          <LoadingBlock label="Loading preference history…" />
        ) : history.length ? (
          <div className="overflow-x-auto rounded-lg border border-ink-100">
            <table className="min-w-full text-left text-xs">
              <thead className="bg-ink-50 text-ink-500">
                <tr>
                  <th className="px-3 py-2 font-medium">When</th>
                  <th className="px-3 py-2 font-medium">From</th>
                  <th className="px-3 py-2 font-medium">To</th>
                  <th className="px-3 py-2 font-medium">Source</th>
                  <th className="px-3 py-2 font-medium">Week (IST)</th>
                </tr>
              </thead>
              <tbody>
                {history.map((row) => (
                  <tr key={row.id} className="border-t border-ink-100">
                    <td className="px-3 py-2 text-ink-700">{fmtDateTime(row.createdAt)}</td>
                    <td className="px-3 py-2">{row.fromPreference || '—'}</td>
                    <td className="px-3 py-2 font-medium text-ink-900">{row.toPreference}</td>
                    <td className="px-3 py-2 text-ink-600">{row.source}</td>
                    <td className="px-3 py-2 tabular text-ink-600">{row.weekStartIst || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="text-xs text-ink-500">No preference changes recorded yet.</p>
        )}
      </div>
    </Card>
  );
}

function CheckLight({ done, label }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span
        className={`size-2.5 shrink-0 rounded-full ${done ? 'bg-emerald-500' : 'bg-red-500'}`}
        aria-hidden
      />
      <span className={`text-sm font-medium ${done ? 'text-emerald-800' : 'text-red-700'}`}>
        {label}
      </span>
    </span>
  );
}

/**
 * The four review decisions share one modal. `reason` is required for reject and
 * suspend (the API enforces it) and optional elsewhere, which is why the config
 * below drives both the copy and the validation.
 */
const DECISIONS = {
  approve: {
    title: 'Approve this application',
    description:
      'The listener becomes discoverable once they go online. Approval does not force them online.',
    confirmLabel: 'Approve',
    variant: 'primary',
    reasonRequired: false,
    notesField: 'verificationNotes',
    notesLabel: 'Verification notes',
    notesPlaceholder: 'ID verified, profile photo acceptable.',
  },
  reject: {
    title: 'Reject this application',
    description:
      'The applicant stays a fully working caller and may re-apply after fixing the issue.',
    confirmLabel: 'Reject',
    variant: 'danger',
    reasonRequired: true,
    reasonLabel: 'Rejection reason',
    reasonPlaceholder: 'Profile photo does not meet guidelines',
    notesField: 'verificationNotes',
    notesLabel: 'Internal notes',
  },
  suspend: {
    title: 'Suspend this listener',
    description:
      'Live sockets are dropped immediately so they stop receiving calls. They remain able to make calls as a caller.',
    confirmLabel: 'Suspend',
    variant: 'danger',
    reasonRequired: true,
    reasonLabel: 'Suspension reason',
    reasonPlaceholder: 'Multiple substantiated abuse reports',
  },
  reactivate: {
    title: 'Reactivate this listener',
    description: 'The listener returns to APPROVED and can go online again when they choose.',
    confirmLabel: 'Reactivate',
    variant: 'primary',
    reasonRequired: false,
    notesField: 'verificationNotes',
    notesLabel: 'Verification notes',
  },
  reopen: {
    title: 'Reopen this application',
    description:
      'Ask the listener to correct details (bank/UPI, profile, etc.). They stay active online and can keep taking calls; they are notified with your reason.',
    confirmLabel: 'Reopen application',
    variant: 'danger',
    reasonRequired: true,
    reasonLabel: 'Reason for reopening',
    reasonPlaceholder: 'Please update your details and resubmit.',
  },
  closeReopen: {
    title: 'Close reopen',
    description:
      'Mark bank/details as reviewed after the listener resubmitted. Clears the reopened flag only — status and online state stay the same. You can reopen again later if needed.',
    confirmLabel: 'Close reopen',
    variant: 'primary',
    reasonRequired: false,
    notesField: 'verificationNotes',
    notesLabel: 'Verification notes',
    notesPlaceholder: 'Bank details verified after resubmit.',
  },
};

/** Calendar age from YYYY-MM-DD (matches server whole-year rule). */
function ageFromDobInput(yyyyMmDd) {
  if (!yyyyMmDd || !/^\d{4}-\d{2}-\d{2}$/.test(yyyyMmDd)) return null;
  const [y, m, d] = yyyyMmDd.split('-').map(Number);
  const now = new Date();
  let age = now.getFullYear() - y;
  const month = now.getMonth() + 1;
  const day = now.getDate();
  if (month < m || (month === m && day < d)) age -= 1;
  return age;
}

function EditProfileModal({ application, onClose }) {
  const [bio, setBio] = useState(application.bio || '');
  const [dateOfBirth, setDateOfBirth] = useState(() => {
    const d = fmtDate(application.dateOfBirth, 'yyyy-MM-dd');
    return d && d !== '—' ? d : '';
  });
  const [selectedIds, setSelectedIds] = useState(
    () => new Set((application.languages || []).map((l) => l.id).filter(Boolean)),
  );

  const { data: languagesData, isLoading: languagesLoading } = useQuery({
    queryKey: qk.languages({ active: true }),
    queryFn: () => languagesApi.list({ active: true }),
  });

  const activeLanguages = languagesData?.data || [];
  // Keep currently selected inactive languages visible so admin can see/remove them.
  const inactiveSelected = (application.languages || []).filter(
    (l) => l.id && l.active === false && selectedIds.has(l.id),
  );

  const computedAge = ageFromDobInput(dateOfBirth);
  const dobValid =
    Boolean(dateOfBirth) && computedAge != null && computedAge >= 18 && computedAge <= 100;

  const mutation = useApiMutation({
    mutationFn: () => {
      const activeIdSet = new Set(activeLanguages.map((l) => l.id));
      // Newly selected languages must be active; drop inactive leftovers on save.
      const languageIds = [...selectedIds].filter((id) => activeIdSet.has(id));
      return listenersApi.updateProfile(application.id, {
        bio: bio.trim() || null,
        languageIds,
        dateOfBirth: dateOfBirth || undefined,
      });
    },
    successMessage: 'Listener profile updated',
    invalidate: [qk.listener(application.id), ['listeners']],
    onSuccess: () => onClose(),
  });

  const toggleLanguage = (id) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const activeSelectedCount = [...selectedIds].filter((id) =>
    activeLanguages.some((l) => l.id === id),
  ).length;
  const canSave = activeSelectedCount >= 1 && dobValid;

  return (
    <Modal
      open
      onClose={onClose}
      title="Edit profile"
      description="Bio, languages, and date of birth. Age is calculated automatically from DOB."
      size="lg"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button
            loading={mutation.isPending}
            disabled={!canSave}
            onClick={() => mutation.mutate()}
          >
            Save changes
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            label="Date of birth"
            required
            hint="Must be 18+. Age updates automatically."
          >
            <Input
              type="date"
              value={dateOfBirth === '—' ? '' : dateOfBirth}
              onChange={(e) => setDateOfBirth(e.target.value)}
            />
          </Field>
          <Field label="Age" hint="Derived from date of birth (not stored separately).">
            <Input
              readOnly
              value={
                computedAge == null
                  ? '—'
                  : computedAge < 18
                    ? `${computedAge} (under 18 — not allowed)`
                    : `${computedAge} years`
              }
            />
          </Field>
        </div>

        <Field label="Bio / description" hint="Shown on the listener profile. Leave empty to clear.">
          <Textarea
            rows={4}
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            maxLength={1000}
            placeholder="Here to listen, judgement free."
          />
        </Field>

        <Field
          label="Languages"
          required
          hint="At least one required. Inactive languages can only be removed, not newly added."
        >
          {languagesLoading ? (
            <LoadingBlock />
          ) : (
            <div className="max-h-64 space-y-2 overflow-y-auto rounded-lg border border-ink-100 p-3">
              {activeLanguages.map((l) => (
                <Checkbox
                  key={l.id}
                  label={l.name}
                  checked={selectedIds.has(l.id)}
                  onChange={() => toggleLanguage(l.id)}
                />
              ))}
              {inactiveSelected.map((l) => (
                <Checkbox
                  key={l.id}
                  label={`${l.name} (inactive)`}
                  description="Deactivated in language master — remove or keep until they re-select an active language."
                  checked={selectedIds.has(l.id)}
                  onChange={() => toggleLanguage(l.id)}
                />
              ))}
              {!activeLanguages.length && !inactiveSelected.length ? (
                <p className="text-sm text-ink-500">No languages in the master list.</p>
              ) : null}
            </div>
          )}
        </Field>

        {!canSave ? (
          <p className="text-sm text-amber-700">Select at least one language before saving.</p>
        ) : null}
        {mutation.error ? <ErrorState error={mutation.error} compact /> : null}
      </div>
    </Modal>
  );
}

function ManualPayoutModal({ application, onClose }) {
  const [notes, setNotes] = useState('');
  const [processImmediately, setProcessImmediately] = useState(true);

  const summary = useQuery({
    queryKey: qk.earningsSummary({ listenerUserId: application.userId }),
    queryFn: () => earningsApi.summary({ listenerUserId: application.userId }),
    enabled: Boolean(application.userId),
  });

  const pendingPaise = summary.data?.pendingAmountPaise || 0;
  const pendingCount = summary.data?.byStatus?.PENDING?.count || 0;

  const mutation = useApiMutation({
    mutationFn: () =>
      payoutsApi.create({
        listenerUserId: application.userId,
        notes: notes.trim() || undefined,
        processImmediately,
      }),
    successMessage: 'Manual payout created',
    invalidate: [['payouts'], ['earnings'], qk.earningsSummary({ listenerUserId: application.userId })],
    onSuccess: onClose,
  });

  return (
    <Modal
      open
      onClose={onClose}
      title="Manual payout"
      description={`Pay pending earnings for ${application.displayName || 'this listener'}. Status becomes SUCCESS when the Cashfree Payouts webhook confirms.`}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button
            onClick={() => mutation.mutate()}
            loading={mutation.isPending}
            disabled={pendingPaise <= 0 || summary.isLoading}
          >
            Create payout
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {mutation.error && <ErrorState error={mutation.error} compact />}
        {summary.error && <ErrorState error={summary.error} compact />}
        <div className="rounded-lg bg-ink-50 px-3.5 py-3 text-sm">
          <p className="text-xs uppercase tracking-wide text-ink-500">Pending to pay</p>
          <p className="mt-1 text-lg font-semibold text-ink-900">
            {summary.isLoading ? '…' : fmtPaise(pendingPaise)}
          </p>
          <p className="text-xs text-ink-500">
            {pendingCount} earning row{pendingCount === 1 ? '' : 's'} · user {application.userId}
          </p>
        </div>
        <Field label="Notes">
          <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={3} />
        </Field>
        <Toggle
          checked={processImmediately}
          onChange={setProcessImmediately}
          label="Process via Cashfree immediately"
        />
      </div>
    </Modal>
  );
}

function ReviewModal({ decision, application, onClose }) {
  const [reason, setReason] = useState('');
  const [notes, setNotes] = useState('');
  const [confirmName, setConfirmName] = useState(false);
  const [confirmDob, setConfirmDob] = useState(false);
  const [confirmPan, setConfirmPan] = useState(false);
  const [confirmBank, setConfirmBank] = useState(false);
  const config = decision ? DECISIONS[decision] : null;

  const mutation = useApiMutation({
    mutationFn: () => {
      const body = {};
      if (config.reasonRequired || reason) body.reason = reason;
      if (config.notesField && notes) body[config.notesField] = notes;
      return listenersApi[decision](application.id, body);
    },
    successMessage:
      decision === 'closeReopen' ? 'Reopen closed' : `Application ${decision}d`,
    invalidate: [['listeners'], ['users'], ['dashboard']],
    onSuccess: () => {
      setReason('');
      setNotes('');
      setConfirmName(false);
      setConfirmDob(false);
      setConfirmPan(false);
      setConfirmBank(false);
      onClose();
    },
  });

  if (!config) return null;

  const approveChecksOk =
    decision !== 'approve' || (confirmName && confirmDob && confirmPan && confirmBank);
  const canSubmit =
    (!config.reasonRequired || reason.trim().length > 0) && approveChecksOk;

  return (
    <Modal
      open
      onClose={onClose}
      title={config.title}
      description={config.description}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant={config.variant}
            onClick={() => mutation.mutate()}
            loading={mutation.isPending}
            disabled={!canSubmit}
          >
            {config.confirmLabel}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {mutation.error && <ErrorState error={mutation.error} compact />}

        {decision === 'approve' && (
          <div className="space-y-2 rounded-lg border border-ink-100 bg-ink-50/60 p-3">
            <p className="text-sm font-medium text-ink-800">
              Confirmed Name, DOB, PAN and Bank all verified?
            </p>
            <p className="text-xs text-ink-500">
              Confirm each item before approving. This is an admin checklist only.
            </p>
            <Checkbox
              label="Confirmed Name"
              checked={confirmName}
              onChange={setConfirmName}
            />
            <Checkbox label="Confirmed DOB" checked={confirmDob} onChange={setConfirmDob} />
            <Checkbox label="Confirmed PAN" checked={confirmPan} onChange={setConfirmPan} />
            <Checkbox label="Confirmed Bank" checked={confirmBank} onChange={setConfirmBank} />
          </div>
        )}

        {(config.reasonRequired || config.reasonLabel) && (
          <Field
            label={config.reasonLabel || 'Reason'}
            required={config.reasonRequired}
            hint={config.reasonRequired ? 'Shown to the applicant in their notification.' : undefined}
          >
            <Textarea
              rows={3}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder={config.reasonPlaceholder}
            />
          </Field>
        )}

        {config.notesField && (
          <Field label={config.notesLabel} hint="Internal only — not shown to the applicant.">
            <Textarea
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder={config.notesPlaceholder}
            />
          </Field>
        )}

        {decision === 'approve' && !application.languages?.length && (
          <p className="rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700">
            This applicant has no languages selected, so approval will be refused. A listener with
            no languages would be invisible to every discovery filter — ask them to re-apply.
          </p>
        )}

        {decision === 'reopen' && application.status === 'APPROVED' && (
          <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">
            Note: Ask this approved listener to update their bank account details (account holder
            name, account number, IFSC / UPI). They stay active and can keep taking calls while
            correcting payout details.
          </p>
        )}
      </div>
    </Modal>
  );
}

function NotesModal({ application, onClose }) {
  const [notes, setNotes] = useState('');

  const mutation = useApiMutation({
    mutationFn: () => listenersApi.addNotes(application.id, { notes }),
    successMessage: 'Notes saved',
    invalidate: [['listeners'], ['listener-notes', application.id], qk.listener(application.id)],
    onSuccess: () => {
      setNotes('');
      onClose();
    },
  });

  return (
    <Modal
      open
      onClose={onClose}
      title="Add verification notes"
      description="Internal record attached to the application. Does not change its status. Prior notes are kept in history."
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button
            onClick={() => mutation.mutate()}
            loading={mutation.isPending}
            disabled={!notes.trim()}
          >
            Save notes
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {mutation.error && <ErrorState error={mutation.error} compact />}
        <Field label="Notes" required>
          <Textarea
            rows={5}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Follow-up call scheduled with the applicant."
          />
        </Field>
      </div>
    </Modal>
  );
}

function VerificationNotesHistoryModal({ application, onClose }) {
  const history = application.verificationNotesHistory;
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['listener-notes', application.id],
    queryFn: () => listenersApi.listNotes(application.id),
    enabled: Boolean(application?.id) && !Array.isArray(history),
    initialData: Array.isArray(history)
      ? { applicationId: application.id, total: history.length, data: history }
      : undefined,
  });

  const rows = data?.data || history || [];

  return (
    <Modal
      open
      onClose={onClose}
      title="Verification notes history"
      description="All notes with date and time (IST)."
      size="lg"
      footer={
        <Button variant="secondary" onClick={onClose}>
          Close
        </Button>
      }
    >
      {error && <ErrorState error={error} onRetry={refetch} compact />}
      {isLoading && !rows.length ? (
        <LoadingBlock />
      ) : rows.length ? (
        <ul className="max-h-[60vh] space-y-3 overflow-y-auto">
          {rows.map((row) => (
            <li
              key={row.id}
              className="rounded-lg border border-ink-100 bg-ink-50/50 px-3 py-2.5"
            >
              <p className="whitespace-pre-wrap text-sm text-ink-800">{row.note}</p>
              <p className="mt-1.5 text-[11px] text-ink-500">
                {fmtDateTimeSeconds(row.createdAt)} IST
                {row.createdByAdmin?.name ? ` · ${row.createdByAdmin.name}` : ''}
              </p>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-ink-500">No verification notes yet.</p>
      )}
    </Modal>
  );
}

export function ListenerDetailPage() {
  const { id } = useParams();
  const location = useLocation();
  const queryClient = useQueryClient();
  const backTo =
    location.state?.from === '/active-listeners' ? '/active-listeners' : '/listeners';
  const backLabel =
    backTo === '/active-listeners' ? 'Back to active listeners' : 'Back to applications';
  const { can, isSubadmin } = useAuth();
  const [decision, setDecision] = useState(null);
  const [notesOpen, setNotesOpen] = useState(false);
  const [notesHistoryOpen, setNotesHistoryOpen] = useState(false);
  const [payoutOpen, setPayoutOpen] = useState(false);
  const [editProfileOpen, setEditProfileOpen] = useState(false);
  const [notifyOpen, setNotifyOpen] = useState(false);
  const [decryptKey, setDecryptKey] = useState('');
  const [revealedApp, setRevealedApp] = useState(null);
  const [panInput, setPanInput] = useState('');

  const { data: application, isLoading, error, refetch } = useQuery({
    queryKey: qk.listener(id),
    queryFn: () => listenersApi.get(id),
  });

  const keyStatus = useQuery({
    queryKey: ['security', 'sensitive-key'],
    queryFn: () => securityApi.sensitiveKeyStatus(),
    enabled: can(P.LISTENERS_APPROVE),
  });

  // Clear any temporarily revealed plaintext when leaving the page.
  useEffect(
    () => () => {
      setDecryptKey('');
      setRevealedApp(null);
    },
    [],
  );

  const syncBeneficiary = useApiMutation({
    mutationFn: () =>
      listenersApi.syncBeneficiary(id, {
        // Pass key for this request when typed; otherwise server uses in-memory unlock.
        decryptionKey: decryptKey.trim() || undefined,
      }),
    successMessage: 'Cashfree beneficiary synced',
    invalidate: [qk.listener(id), ['listeners']],
  });

  const enableDailyPayout = useApiMutation({
    mutationFn: () =>
      listenersApi.enableDailyPayout(id, {
        decryptionKey: decryptKey.trim() || undefined,
        requiresApproval: true,
      }),
    successMessage: (data) =>
      data?.ok ? 'Daily Razorpay payout enabled' : data?.message || 'Razorpay setup failed',
    invalidate: [qk.listener(id), ['listeners']],
  });

  const disableDailyPayout = useApiMutation({
    mutationFn: () => listenersApi.disableDailyPayout(id),
    successMessage: 'Daily Razorpay payout disabled',
    invalidate: [qk.listener(id), ['listeners']],
  });

  const retryDailyPayoutSetup = useApiMutation({
    mutationFn: () =>
      listenersApi.retryDailyPayoutSetup(id, {
        decryptionKey: decryptKey.trim() || undefined,
      }),
    successMessage: (data) =>
      data?.ok ? 'Razorpay fund account ready' : data?.message || 'Razorpay setup failed',
    invalidate: [qk.listener(id), ['listeners']],
  });

  const updateDailyApproval = useApiMutation({
    mutationFn: (requiresApproval) =>
      listenersApi.updateDailyPayoutSettings(id, { requiresApproval }),
    successMessage: 'Daily payout approval setting updated',
    invalidate: [qk.listener(id), ['listeners']],
  });

  const unlockKey = useApiMutation({
    mutationFn: () => securityApi.unlockSensitiveKey({ decryptionKey: decryptKey }),
    successMessage: 'Decryption key unlocked for this server process',
    invalidate: [['security', 'sensitive-key'], qk.listener(id)],
  });

  const lockKey = useApiMutation({
    mutationFn: () => securityApi.lockSensitiveKey(),
    successMessage: 'Decryption key cleared from server memory',
    invalidate: [['security', 'sensitive-key']],
    onSuccess: () => {
      setDecryptKey('');
      setRevealedApp(null);
    },
  });

  const revealBank = useApiMutation({
    mutationFn: () => listenersApi.revealBank(id, { decryptionKey: decryptKey }),
    successMessage: 'Phone & bank details revealed for this view only',
    onSuccess: (data) => setRevealedApp(data),
  });

  const revealPhone = useApiMutation({
    mutationFn: () => listenersApi.revealPhone(id, { decryptionKey: decryptKey }),
    successMessage: 'Listener phone revealed for this view only',
    onSuccess: (data) => setRevealedApp(data),
  });

  const setPan = useApiMutation({
    mutationFn: (panNumber) => listenersApi.setPan(id, { panNumber }),
    successMessage: 'PAN saved (encrypted)',
    // Only refresh list caches. Detail is patched below — invalidating
    // ['listeners'] / detail here can refetch stale data and wipe the update.
    invalidate: [['listeners', 'list']],
    onSuccess: (data, panNumber) => {
      setPanInput('');
      const masked =
        data?.panNumberMasked ||
        (panNumber && panNumber.length >= 5 ? `XXXXX${panNumber.slice(5)}` : null);
      const panPatch = {
        panNumberMasked: masked,
        panProvided: Boolean(data?.panProvided ?? masked),
        panRevealed: Boolean(data?.panRevealed),
        ...(data?.panNumber ? { panNumber: data.panNumber } : {}),
      };
      const next = data ? { ...data, ...panPatch } : panPatch;
      queryClient.setQueryData(qk.listener(id), (prev) =>
        prev ? { ...prev, ...next } : next,
      );
      // view = revealedApp || application — keep overlay in sync or UI stays stale.
      setRevealedApp((prev) => (prev ? { ...prev, ...panPatch } : prev));
    },
  });

  const forceOffline = useApiMutation({
    mutationFn: () => listenersApi.forceOffline(id),
    successMessage: 'Listener set offline',
    invalidate: [qk.listener(id), ['listeners']],
  });

  const professionalVerify = useApiMutation({
    mutationFn: () => listenersApi.professionalVerify(id),
    successMessage: 'Professional verification approved',
    invalidate: [qk.listener(id), ['listeners']],
  });

  const adminChecks = useApiMutation({
    mutationFn: (body) => listenersApi.setAdminChecks(id, body),
    successMessage: 'Check updated',
    invalidate: [['listeners']],
    onSuccess: (data) => {
      if (data) queryClient.setQueryData(qk.listener(id), data);
    },
  });

  /** Flip checkbox immediately; roll back if the save fails. */
  const toggleAdminCheck = (body) => {
    const key = qk.listener(id);
    const prev = queryClient.getQueryData(key);
    if (prev) {
      const next = { ...prev, ...body };
      if (body.bankAccountVerified !== undefined) {
        next.bankAccountVerifiedAt = body.bankAccountVerified
          ? new Date().toISOString()
          : null;
      }
      if (body.directSoundVerified !== undefined) {
        next.directSoundVerifiedAt = body.directSoundVerified
          ? new Date().toISOString()
          : null;
      }
      if (body.panAadhaarVerified !== undefined) {
        next.panAadhaarVerifiedAt = body.panAadhaarVerified
          ? new Date().toISOString()
          : null;
      }
      if (body.nameDobVerified !== undefined) {
        next.nameDobVerifiedAt = body.nameDobVerified ? new Date().toISOString() : null;
      }
      queryClient.setQueryData(key, next);
    }
    adminChecks.mutate(body, {
      onError: () => {
        if (prev) queryClient.setQueryData(key, prev);
      },
    });
  };

  const [photoError, setPhotoError] = useState('');
  const uploadPhoto = useApiMutation({
    mutationFn: (file) => {
      const fd = new FormData();
      fd.append('file', file);
      return listenersApi.uploadPhoto(id, fd);
    },
    successMessage: 'Profile photo updated',
    invalidate: [qk.listener(id), ['listeners']],
    onSuccess: () => setPhotoError(''),
  });
  const clearPhoto = useApiMutation({
    mutationFn: () => listenersApi.clearPhoto(id),
    successMessage: 'Profile photo removed',
    invalidate: [qk.listener(id), ['listeners']],
    onSuccess: () => setPhotoError(''),
  });

  const onPickPhoto = (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const ok = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'].includes(file.type);
    if (!ok) {
      setPhotoError('Only JPEG, PNG, WebP or GIF images are allowed');
      return;
    }
    setPhotoError('');
    uploadPhoto.mutate(file);
  };

  if (isLoading) return <LoadingBlock label="Loading application…" />;
  if (error) return <ErrorState error={error} onRetry={refetch} />;

  const view = revealedApp || application;
  const bank = view.bankDetails || {};
  const { status } = application;

  // Mirrors the backend's allowed transitions, so the UI cannot offer an action
  // that would come back as INVALID_STATUS_TRANSITION.
  const canApprove = status === 'PENDING' && can(P.LISTENERS_APPROVE);
  const canReject = status === 'PENDING' && can(P.LISTENERS_APPROVE);
  const canSuspend = status === 'APPROVED' && can(P.LISTENERS_SUSPEND);
  const canForceOffline =
    status === 'APPROVED' && Boolean(application.online) && can(P.LISTENERS_APPROVE);
  const canReactivate = status === 'SUSPENDED' && can(P.LISTENERS_SUSPEND);
  const canReopen =
    (status === 'APPROVED' || status === 'PENDING') && can(P.LISTENERS_APPROVE);
  const canCloseReopen =
    Boolean(application.isReopened) &&
    (status === 'APPROVED' || status === 'PENDING') &&
    can(P.LISTENERS_APPROVE);
  const canProfessionalVerify =
    status === 'APPROVED' &&
    !application.isProfessionalVerified &&
    can(P.LISTENERS_APPROVE);
  const canManualPayout = status === 'APPROVED' && can(P.PAYOUTS_WRITE) && Boolean(application.userId);

  return (
    <>
      <PageHeader
        breadcrumb={
          <Link
            to={backTo}
            className="mb-1.5 inline-flex items-center gap-1 text-xs text-ink-500 hover:text-ink-700"
          >
            <ArrowLeft className="size-3.5" />
            {backLabel}
          </Link>
        }
        title={
          <span className="inline-flex items-center gap-3">
            {application.photoUrl ? (
              <img
                src={application.photoUrl}
                alt=""
                className="size-12 rounded-full object-cover ring-1 ring-ink-200"
              />
            ) : (
              <span className="flex size-12 items-center justify-center rounded-full bg-ink-100 text-lg font-semibold text-ink-500">
                {(application.displayName || '?').slice(0, 1).toUpperCase()}
              </span>
            )}
            {application.displayName || 'Listener application'}
          </span>
        }
        description={`${titleCase(application.gender)} · ${application.country || 'Unknown country'}`}
        actions={
          <>
            <Link
              to={`/listener-calling-time?search=${encodeURIComponent(application.mobileNumber || application.displayName || '')}`}
              className="inline-flex items-center gap-1.5 rounded-lg border border-ink-200 bg-white px-3 py-2 text-sm font-medium text-ink-700 shadow-sm hover:bg-ink-50"
            >
              <Clock className="size-4 text-ink-500" />
              Calling time
            </Link>
            {can(P.NOTIFICATIONS_SEND) && application.userId && (
              <Button variant="secondary" onClick={() => setNotifyOpen(true)}>
                <Bell className="size-4" />
                Send notification
              </Button>
            )}
            {can(P.LISTENERS_APPROVE) && (
              <Button variant="secondary" onClick={() => setNotesOpen(true)}>
                <StickyNote className="size-4" />
                Add notes
              </Button>
            )}
            {can(P.LISTENERS_APPROVE) && (
              <Button variant="secondary" onClick={() => setEditProfileOpen(true)}>
                <Pencil className="size-4" />
                Edit profile
              </Button>
            )}
            {canReject && (
              <Button variant="secondary" onClick={() => setDecision('reject')}>
                <X className="size-4" />
                Reject
              </Button>
            )}
            {canApprove && (
              <Button onClick={() => setDecision('approve')}>
                <Check className="size-4" />
                Approve
              </Button>
            )}
            {canForceOffline && (
              <Button
                variant="secondary"
                loading={forceOffline.isPending}
                onClick={() => {
                  if (
                    !window.confirm(
                      'Set this listener offline? They leave discovery immediately and can go online again themselves.',
                    )
                  ) {
                    return;
                  }
                  forceOffline.mutate();
                }}
              >
                <WifiOff className="size-4" />
                Set offline
              </Button>
            )}
            {canSuspend && (
              <Button variant="danger" onClick={() => setDecision('suspend')}>
                <PauseCircle className="size-4" />
                Suspend
              </Button>
            )}
            {canReactivate && (
              <Button onClick={() => setDecision('reactivate')}>
                <PlayCircle className="size-4" />
                Reactivate
              </Button>
            )}
            {canReopen && (
              <Button variant="secondary" onClick={() => setDecision('reopen')}>
                <RefreshCw className="size-4" />
                Reopen
              </Button>
            )}
            {canCloseReopen && (
              <Button onClick={() => setDecision('closeReopen')}>
                <Check className="size-4" />
                Close reopen
              </Button>
            )}
            {canProfessionalVerify && (
              <Button
                variant="secondary"
                loading={professionalVerify.isPending}
                onClick={() => professionalVerify.mutate()}
              >
                <ShieldCheck className="size-4" />
                Professional verify
              </Button>
            )}
            {canManualPayout && (
              <Button variant="secondary" onClick={() => setPayoutOpen(true)}>
                <Banknote className="size-4" />
                Manual payout
              </Button>
            )}
          </>
        }
      />

      <div className="grid gap-4 lg:grid-cols-3">
        <Card title="Application" className="lg:col-span-2">
          <DescList
            items={[
              {
                label: 'Status',
                value: (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <StatusBadge status={status} />
                    {application.isReopened && <Badge tone="warning">Reopened</Badge>}
                    {application.isReopened && application.resubmittedAt && (
                      <Badge tone="success">Details updated</Badge>
                    )}
                  </div>
                ),
              },
              {
                label: 'Availability',
                value:
                  status === 'APPROVED' ? (
                    application.online && application.busy ? (
                      <Badge tone="warning" dot>
                        Busy
                      </Badge>
                    ) : application.online ? (
                      <Badge tone="success" dot>
                        Online
                      </Badge>
                    ) : (
                      <span>
                        Offline
                        <span className="ml-1.5 text-xs text-ink-500">
                          {application.manualOffline
                            ? '(went offline manually — only they can go online)'
                            : '(not taking calls — only they can go online)'}
                        </span>
                      </span>
                    )
                  ) : (
                    '—'
                  ),
              },
              {
                label: 'Caller rating',
                value: (() => {
                  const count =
                    Number(application.ratingCount ?? application.stats?.ratingCount) || 0;
                  const sum =
                    Number(application.ratingSum ?? application.stats?.ratingSum) || 0;
                  const avg = application.avgRating ?? application.stats?.avgRating ?? null;
                  if (!count || avg == null) {
                    return <span className="text-ink-500">No ratings yet</span>;
                  }
                  return (
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center gap-1 text-sm font-semibold text-ink-900">
                          <Star className="size-4 fill-amber-400 text-amber-400" />
                          <span className="tabular">{avg}</span>
                        </span>
                        <Badge tone="neutral">{count} rating{count === 1 ? '' : 's'}</Badge>
                      </div>
                      <p className="text-xs text-ink-500">
                        How it&apos;s calculated: sum of all stars ({sum}) ÷ number of ratings (
                        {count}) = {avg} (rounded to 1 decimal).
                      </p>
                    </div>
                  );
                })(),
                full: true,
              },
              {
                label: 'Age',
                value:
                  application.age != null ? (
                    `${application.age} years`
                  ) : (
                    <span className="text-amber-700">
                      No date of birth on file — edit profile to set DOB
                    </span>
                  ),
              },
              {
                label: 'Date of birth',
                value: (
                  <span className="inline-flex items-center gap-2">
                    {fmtDate(application.dateOfBirth)}
                    {can(P.LISTENERS_APPROVE) && (
                      <button
                        type="button"
                        className="text-xs font-medium text-brand-700 hover:underline"
                        onClick={() => setEditProfileOpen(true)}
                      >
                        Edit
                      </button>
                    )}
                  </span>
                ),
              },
              {
                label: 'Phone number',
                value: (
                  <span className="font-mono tabular">
                    {`${view.user?.countryCode || ''} ${view.user?.mobileNumber || ''}`.trim() || '—'}
                  </span>
                ),
              },
              { label: 'Email', value: view.user?.email || '—' },
              can(P.LISTENERS_APPROVE) && {
                label: 'Unmask phone',
                value: (
                  <span className="text-xs text-ink-600">
                    {isSubadmin
                      ? 'Use Reveal phone below with the shared subadmin phone key. Bank details stay locked.'
                      : 'Use Reveal phone & bank in Payout details below with the permanent decryption key.'}
                  </span>
                ),
                full: true,
              },
              {
                label: 'Photo',
                value: (
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-start gap-3">
                      {application.photoUrl ? (
                        <a
                          href={application.photoUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-2 break-all text-brand-600 hover:underline"
                        >
                          <img
                            src={application.photoUrl}
                            alt=""
                            className="size-14 rounded-lg object-cover ring-1 ring-ink-200"
                          />
                          Open full size
                        </a>
                      ) : (
                        <span className="flex size-14 items-center justify-center rounded-lg bg-ink-50 text-xs text-ink-400 ring-1 ring-ink-200">
                          No photo
                        </span>
                      )}
                      {can(P.LISTENERS_APPROVE) && (
                        <div className="min-w-0 flex-1 space-y-2">
                          <input
                            type="file"
                            accept="image/jpeg,image/png,image/webp,image/gif"
                            onChange={onPickPhoto}
                            disabled={uploadPhoto.isPending || clearPhoto.isPending}
                            className="block w-full text-xs text-ink-600 file:mr-3 file:rounded-md file:border-0 file:bg-ink-100 file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-ink-800 hover:file:bg-ink-200"
                          />
                          <p className="text-xs text-ink-500">
                            JPEG, PNG, WebP or GIF (max 5 MB). Replaces the current photo.
                          </p>
                          {application.photoUrl && (
                            <Button
                              size="sm"
                              variant="ghost"
                              className="text-red-600 hover:bg-red-50"
                              loading={clearPhoto.isPending}
                              disabled={uploadPhoto.isPending}
                              onClick={() => clearPhoto.mutate()}
                            >
                              Remove photo
                            </Button>
                          )}
                        </div>
                      )}
                    </div>
                    {(photoError || uploadPhoto.error?.message || clearPhoto.error?.message) && (
                      <p className="text-xs text-red-600">
                        {photoError || uploadPhoto.error?.message || clearPhoto.error?.message}
                      </p>
                    )}
                  </div>
                ),
                full: true,
              },
              {
                label: 'Voice note',
                value: application.voiceNoteUrl ? (
                  <div className="space-y-2">
                    <audio
                      controls
                      preload="metadata"
                      src={application.voiceNoteUrl}
                      className="w-full max-w-md"
                    >
                      Your browser does not support audio playback.
                    </audio>
                    <a
                      href={application.voiceNoteUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-block text-xs font-medium text-brand-600 hover:underline"
                    >
                      Open / download
                    </a>
                  </div>
                ) : (
                  <span className="text-ink-500">Not submitted</span>
                ),
                full: true,
              },
              { label: 'Application id', value: application.id, mono: true },
              { label: 'User id', value: application.userId, mono: true },
              {
                label: 'Public id',
                value: application.user?.publicId || '—',
                mono: true,
              },
              { label: 'Submitted', value: fmtDateTime(application.submittedAt) },
              { label: 'Last seen', value: application.lastSeenAt ? fmtRelative(application.lastSeenAt) : '—' },
              { label: 'Reviewed', value: fmtDateTime(application.reviewedAt) },
              { label: 'Re-applications', value: application.reapplyCount ?? 0 },
              { label: 'Bio', value: application.bio, full: true },
              {
                label: 'Profession',
                value: application.profession?.name || '—',
              },
              {
                label: 'Professional verification',
                value: application.isProfessionalVerified ? (
                  <Badge tone="success">Verified</Badge>
                ) : (
                  <Badge>Not verified</Badge>
                ),
              },
              {
                label: 'Bank account',
                value: (
                  <CheckLight
                    done={Boolean(application.bankAccountVerified)}
                    label={application.bankAccountVerified ? 'Done' : 'Not done'}
                  />
                ),
              },
              {
                label: 'Direct, sound verification',
                value: (
                  <CheckLight
                    done={Boolean(application.directSoundVerified)}
                    label={application.directSoundVerified ? 'Done' : 'Not done'}
                  />
                ),
              },
              {
                label: 'PAN Card / Aadhaar',
                value: (
                  <CheckLight
                    done={Boolean(application.panAadhaarVerified)}
                    label={application.panAadhaarVerified ? 'Done' : 'Not done'}
                  />
                ),
              },
              {
                label: 'Name and DOB',
                value: (
                  <CheckLight
                    done={Boolean(application.nameDobVerified)}
                    label={application.nameDobVerified ? 'Done' : 'Not done'}
                  />
                ),
              },
              application.reopenReason && {
                label: 'Reopen reason',
                value: <span className="text-amber-800">{application.reopenReason}</span>,
                full: true,
              },
              application.resubmittedAt && {
                label: 'Resubmitted',
                value: fmtDateTime(application.resubmittedAt),
              },
              application.rejectionReason && {
                label: 'Rejection reason',
                value: <span className="text-red-700">{application.rejectionReason}</span>,
                full: true,
              },
              application.suspensionReason && {
                label: 'Suspension reason',
                value: <span className="text-red-700">{application.suspensionReason}</span>,
                full: true,
              },
              {
                label: 'Verification notes',
                value: (
                  <div className="space-y-2">
                    {application.verificationNotes ? (
                      <span className="whitespace-pre-wrap">{application.verificationNotes}</span>
                    ) : (
                      <span className="text-ink-400">No notes yet</span>
                    )}
                    <div>
                      <button
                        type="button"
                        className="text-xs font-medium text-brand-600 hover:underline"
                        onClick={() => setNotesHistoryOpen(true)}
                      >
                        Show all verification notes
                      </button>
                    </div>
                  </div>
                ),
                full: true,
              },
              {
                label: 'PAN',
                value: view.panRevealed
                  ? view.panNumber || '—'
                  : view.panNumberMasked || (view.panProvided ? '••••' : '—'),
                mono: true,
              },
            ]}
          />
        </Card>

        <div className="space-y-4">
          <Card
            title="Review checks"
            description="Admin-only. These do not change approval, discovery, or payouts."
          >
            <div className="space-y-3">
              <Checkbox
                label="Bank account"
                description={
                  application.bankAccountVerified
                    ? `Done${application.bankAccountVerifiedAt ? ` · ${fmtDateTimeSeconds(application.bankAccountVerifiedAt)}` : ''}`
                    : 'Not done'
                }
                checked={Boolean(application.bankAccountVerified)}
                disabled={!can(P.LISTENERS_APPROVE)}
                onChange={(checked) => toggleAdminCheck({ bankAccountVerified: checked })}
              />
              <Checkbox
                label="Direct, sound verification"
                description={
                  application.directSoundVerified
                    ? `Done${application.directSoundVerifiedAt ? ` · ${fmtDateTimeSeconds(application.directSoundVerifiedAt)}` : ''}`
                    : 'Not done'
                }
                checked={Boolean(application.directSoundVerified)}
                disabled={!can(P.LISTENERS_APPROVE)}
                onChange={(checked) => toggleAdminCheck({ directSoundVerified: checked })}
              />
              <Checkbox
                label="PAN Card / Aadhaar"
                description={
                  application.panAadhaarVerified
                    ? `Done${application.panAadhaarVerifiedAt ? ` · ${fmtDateTimeSeconds(application.panAadhaarVerifiedAt)}` : ''}`
                    : 'Not done'
                }
                checked={Boolean(application.panAadhaarVerified)}
                disabled={!can(P.LISTENERS_APPROVE)}
                onChange={(checked) => toggleAdminCheck({ panAadhaarVerified: checked })}
              />
              <Checkbox
                label="Name and DOB"
                description={
                  application.nameDobVerified
                    ? `Done${application.nameDobVerifiedAt ? ` · ${fmtDateTimeSeconds(application.nameDobVerifiedAt)}` : ''}`
                    : 'Not done'
                }
                checked={Boolean(application.nameDobVerified)}
                disabled={!can(P.LISTENERS_APPROVE)}
                onChange={(checked) => toggleAdminCheck({ nameDobVerified: checked })}
              />
              {adminChecks.error && <ErrorState error={adminChecks.error} compact />}
            </div>
          </Card>

          <Card
            title="Languages"
            description="At least one is mandatory. Deactivated languages remain listed here."
            actions={
              can(P.LISTENERS_APPROVE) ? (
                <Button size="sm" variant="secondary" onClick={() => setEditProfileOpen(true)}>
                  <Pencil className="size-3.5" />
                  Edit
                </Button>
              ) : null
            }
          >
            {application.languages?.length ? (
              <div className="flex flex-wrap gap-2">
                {application.languages.map((l) => (
                  <Badge key={l.id || l.name} tone={l.active === false ? 'neutral' : 'brand'}>
                    {l.name}
                    {l.active === false && ' (inactive)'}
                  </Badge>
                ))}
              </div>
            ) : (
              <p className="text-sm text-amber-700">
                No languages selected. Approval will be refused until the applicant re-applies with
                at least one.
              </p>
            )}
            {can(P.LISTENERS_APPROVE) && (
              <div className="mt-3 border-t border-ink-100 pt-3">
                <p className="mb-1 text-xs font-medium text-ink-500">Bio</p>
                <p className="whitespace-pre-wrap text-sm text-ink-800">
                  {application.bio?.trim() ? application.bio : '—'}
                </p>
              </div>
            )}
          </Card>

          {application.userId && (
            <Card title="Account">
              <Link
                to={`/users/${application.userId}`}
                className="text-sm font-medium text-brand-600 hover:underline"
              >
                Open user account
              </Link>
              <p className="mt-2 text-xs text-ink-500">
                Listener status never affects caller ability — this account can make calls whatever
                the application says.
              </p>
            </Card>
          )}
        </div>

        {application.userId && <ActivityBonusPreferenceCard application={application} />}

        <Card
          title="PAN card"
          description="Admin-only. Stored encrypted; shown masked like phone until revealed with the permanent key."
          className="lg:col-span-2"
        >
          <DescList
            items={[
              {
                label: 'PAN number',
                value: view.panRevealed
                  ? view.panNumber || '—'
                  : view.panNumberMasked || (view.panProvided ? '••••' : 'Not set'),
                mono: true,
              },
            ]}
          />
          {can(P.LISTENERS_APPROVE) && (
            <div className="mt-3 space-y-2 border-t border-ink-100 pt-3">
              <Field
                label={view.panProvided ? 'Update PAN' : 'Enter PAN'}
                hint="Indian PAN format, e.g. ABCDE1234F. Encrypted when the server key is unlocked."
              >
                <Input
                  value={panInput}
                  onChange={(e) => setPanInput(e.target.value.toUpperCase())}
                  maxLength={10}
                  placeholder="ABCDE1234F"
                  className="font-mono uppercase"
                  autoComplete="off"
                />
              </Field>
              <Button
                size="sm"
                loading={setPan.isPending}
                disabled={!/^[A-Z]{5}[0-9]{4}[A-Z]$/.test(panInput.trim().toUpperCase())}
                onClick={() => setPan.mutate(panInput.trim().toUpperCase())}
              >
                Save PAN
              </Button>
              {setPan.error && <ErrorState error={setPan.error} compact />}
            </div>
          )}
        </Card>

        <Card
          title="Payout details"
          description={
            isSubadmin
              ? 'Bank details stay masked for subadmins. Enter the shared phone-only key below to reveal phone. Bank details cannot be revealed.'
              : 'Phone and bank details are masked by default. Enter the permanent decryption key below to reveal phone, bank, and PAN. The key is never stored.'
          }
          className="lg:col-span-2"
        >
          {can(P.LISTENERS_APPROVE) && isSubadmin && (
            <div className="mb-4 space-y-2 rounded-lg border border-ink-100 bg-ink-50/60 p-3">
              <Field
                label="Phone reveal key"
                hint="Shared permanent phone-only key. Reveals listener phone only — never bank details."
              >
                <Input
                  type="password"
                  autoComplete="off"
                  value={decryptKey}
                  onChange={(e) => setDecryptKey(e.target.value)}
                  placeholder="Enter phone reveal key"
                />
              </Field>
              <div className="flex flex-wrap gap-2">
                <Button
                  size="sm"
                  variant="secondary"
                  loading={revealPhone.isPending}
                  disabled={!decryptKey.trim()}
                  onClick={() => revealPhone.mutate()}
                >
                  <Eye className="size-4" />
                  Reveal phone
                </Button>
                {revealedApp && (
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => {
                      setDecryptKey('');
                      setRevealedApp(null);
                    }}
                  >
                    <EyeOff className="size-4" />
                    Remask
                  </Button>
                )}
              </div>
              {revealPhone.error && <ErrorState error={revealPhone.error} compact />}
            </div>
          )}

          {can(P.LISTENERS_APPROVE) && !isSubadmin && (
            <div className="mb-4 space-y-2 rounded-lg border border-ink-100 bg-ink-50/60 p-3">
              <p className="text-xs text-ink-600">
                Server key status:{' '}
                <span className="font-medium">
                  {keyStatus.data?.unlocked ? 'Unlocked (memory only)' : 'Locked'}
                </span>
              </p>
              <Field label="Permanent decryption key" hint="Held only in memory for this session. Never saved.">
                <Input
                  type="password"
                  autoComplete="off"
                  value={decryptKey}
                  onChange={(e) => setDecryptKey(e.target.value)}
                  placeholder="Enter permanent decryption key"
                />
              </Field>
              <div className="flex flex-wrap gap-2">
                <Button
                  size="sm"
                  variant="secondary"
                  loading={unlockKey.isPending}
                  disabled={!decryptKey.trim()}
                  onClick={() => unlockKey.mutate()}
                >
                  Unlock for Cashfree
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  loading={revealBank.isPending}
                  disabled={!decryptKey.trim()}
                  onClick={() => revealBank.mutate()}
                >
                  <Eye className="size-4" />
                  Reveal phone, bank & PAN
                </Button>
                {(revealedApp || keyStatus.data?.unlocked) && (
                  <Button
                    size="sm"
                    variant="secondary"
                    loading={lockKey.isPending}
                    onClick={() => lockKey.mutate()}
                  >
                    <EyeOff className="size-4" />
                    Clear key / remask
                  </Button>
                )}
              </div>
              {(unlockKey.error || revealBank.error || lockKey.error) && (
                <ErrorState error={unlockKey.error || revealBank.error || lockKey.error} compact />
              )}
            </div>
          )}

          {bank.provided ? (
            <>
              <DescList
                items={[
                  {
                    label: 'Account holder',
                    value: bank.accountHolderName || bank.accountHolderNameMasked || '—',
                  },
                  { label: 'Bank', value: bank.bankName },
                  {
                    label: 'Account number',
                    value: bank.revealed
                      ? bank.bankAccountNumber
                      : bank.bankAccountNumberMasked,
                    mono: true,
                  },
                  { label: 'IFSC', value: bank.ifscCode, mono: true },
                  {
                    label: 'UPI id',
                    value: bank.revealed ? bank.upiId : bank.upiIdMasked || bank.upiId,
                    mono: true,
                  },
                  {
                    label: 'Cashfree beneficiary',
                    value: application.beneficiaryStatus || 'NONE',
                  },
                  {
                    label: 'Beneficiary id',
                    value: application.cashfreeBeneId || '—',
                    mono: true,
                  },
                ]}
              />
              {application.beneficiaryError && (
                <p className="mt-2 text-xs text-amber-700">{application.beneficiaryError}</p>
              )}
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <p className="text-xs text-ink-500">
                  Unlock the permanent key before syncing Cashfree when details are encrypted.
                </p>
                <div className="flex flex-wrap gap-2">
                  {can(P.PAYOUTS_WRITE) && (
                    <Button
                      size="sm"
                      variant="secondary"
                      loading={syncBeneficiary.isPending}
                      onClick={() => syncBeneficiary.mutate()}
                    >
                      Sync Cashfree beneficiary
                    </Button>
                  )}
                  {canManualPayout && (
                    <Button size="sm" onClick={() => setPayoutOpen(true)}>
                      <Banknote className="size-4" />
                      Manual payout
                    </Button>
                  )}
                </div>
                {syncBeneficiary.error && (
                  <div className="mt-2">
                    <ErrorState error={syncBeneficiary.error} compact />
                  </div>
                )}
              </div>
            </>
          ) : (
            <div className="rounded-lg bg-amber-50 px-3.5 py-3 text-sm text-amber-800">
              <p className="font-medium">No usable payout details on file.</p>
              <p className="mt-1 text-xs">
                {bank.bankAccountNumberMasked
                  ? 'Some fields are present but the set is incomplete, so a payout would fail.'
                  : 'This application was submitted before payout details were collected.'}{' '}
                Account holder name, account number, IFSC, bank name and UPI id are all required. Ask
                the listener to complete them, otherwise their earnings cannot be paid out.
              </p>
            </div>
          )}
        </Card>

        {can(P.PAYOUTS_WRITE) && (
          <Card
            title="Daily Razorpay payout"
            description="Opt-in only (default off). Enabling creates a Razorpay contact + fund account from bank details. Max 70% of available. Weekly bank payouts stay synced."
            className="lg:col-span-2"
          >
            <DescList
              items={[
                {
                  label: 'Daily payout',
                  value: application.dailyPayoutEnabled ? 'Enabled' : 'Disabled',
                },
                {
                  label: 'Admin approval',
                  value: application.dailyPayoutRequiresApproval === false ? 'Off' : 'On (default)',
                },
                {
                  label: 'Razorpay setup',
                  value: application.razorpayPayoutSetupStatus || 'NONE',
                },
                {
                  label: 'Fund account',
                  value: application.razorpayFundAccountId || '—',
                  mono: true,
                },
              ]}
            />
            {application.razorpayPayoutSetupError && (
              <p className="mt-2 text-xs text-amber-700">{application.razorpayPayoutSetupError}</p>
            )}
            {(enableDailyPayout.error ||
              disableDailyPayout.error ||
              retryDailyPayoutSetup.error ||
              updateDailyApproval.error) && (
              <div className="mt-2">
                <ErrorState
                  error={
                    enableDailyPayout.error ||
                    disableDailyPayout.error ||
                    retryDailyPayoutSetup.error ||
                    updateDailyApproval.error
                  }
                  compact
                />
              </div>
            )}
            <div className="mt-3 flex flex-wrap items-center gap-2">
              {!application.dailyPayoutEnabled ? (
                <Button
                  size="sm"
                  loading={enableDailyPayout.isPending}
                  onClick={() => enableDailyPayout.mutate()}
                >
                  Enable daily payout
                </Button>
              ) : (
                <Button
                  size="sm"
                  variant="secondary"
                  loading={disableDailyPayout.isPending}
                  onClick={() => disableDailyPayout.mutate()}
                >
                  Disable daily payout
                </Button>
              )}
              {(application.razorpayPayoutSetupStatus === 'FAILED' ||
                application.razorpayPayoutSetupStatus === 'NONE') && (
                <Button
                  size="sm"
                  variant="secondary"
                  loading={retryDailyPayoutSetup.isPending}
                  onClick={() => retryDailyPayoutSetup.mutate()}
                >
                  Retry Razorpay setup
                </Button>
              )}
              {application.dailyPayoutEnabled && (
                <Toggle
                  checked={application.dailyPayoutRequiresApproval !== false}
                  onChange={(checked) => updateDailyApproval.mutate(checked)}
                  label="Require admin approval before payout"
                />
              )}
            </div>
          </Card>
        )}
      </div>

      {decision && (
        <ReviewModal
          decision={decision}
          application={application}
          onClose={() => setDecision(null)}
        />
      )}
      {notesOpen && <NotesModal application={application} onClose={() => setNotesOpen(false)} />}
      {notesHistoryOpen && (
        <VerificationNotesHistoryModal
          application={view}
          onClose={() => setNotesHistoryOpen(false)}
        />
      )}
      {editProfileOpen && (
        <EditProfileModal application={application} onClose={() => setEditProfileOpen(false)} />
      )}
      {notifyOpen && application.userId && (
        <SendNotificationModal
          open={notifyOpen}
          onClose={() => setNotifyOpen(false)}
          userId={application.userId}
          userLabel={application.displayName || application.mobileNumber || application.userId}
        />
      )}
      {payoutOpen && (
        <ManualPayoutModal application={application} onClose={() => setPayoutOpen(false)} />
      )}
    </>
  );
}
