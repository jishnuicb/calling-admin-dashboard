import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { BadgeCheck, Download, Mic, Pencil, Star, UserCheck } from 'lucide-react';
import { languagesApi, listenersApi } from '../api/endpoints';
import { qk } from '../api/queryKeys';
import { AdminMaskedName } from '../components/AdminMaskedName';
import { ClippedText } from '../components/ClippedText';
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
  SearchInput,
  Select,
  StatusBadge,
} from '../components/ui';
import { useTableState } from '../hooks/useTableState';
import { useApiMutation } from '../hooks/useApiMutation';
import { useAuth } from '../auth/AuthContext';
import { P } from '../auth/permissions';
import { useToast } from '../components/ui/Toast';
import { fmtDate, fmtDateTimeSeconds, fmtRelative, titleCase } from '../lib/format';

/** Loads and shows full verification-notes history (IST timestamps). */
function VerificationNotesHistoryModal({ applicationId, displayName, onClose }) {
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['listener-notes', applicationId],
    queryFn: () => listenersApi.listNotes(applicationId),
    enabled: Boolean(applicationId),
  });

  const rows = data?.data || [];

  return (
    <Modal
      open
      onClose={onClose}
      title="Verification notes history"
      description={displayName ? `All notes for ${displayName}` : 'All notes for this application'}
      size="lg"
      footer={
        <Button variant="secondary" onClick={onClose}>
          Close
        </Button>
      }
    >
      {error && <ErrorState error={error} onRetry={refetch} compact />}
      {isLoading ? (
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

function CheckLight({ done, label }) {
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
      <span
        className={`size-2.5 shrink-0 rounded-full ${done ? 'bg-emerald-500' : 'bg-red-500'}`}
        aria-hidden
      />
      <span className={`text-xs font-medium ${done ? 'text-emerald-800' : 'text-red-700'}`}>
        {label}
      </span>
    </span>
  );
}

const PAGE_VARIANTS = {
  applications: {
    title: 'Listener applications',
    description:
      'Pending, rejected, and suspended applications. Approved listeners are under Active listeners.',
    emptyTitle: 'No applications match these filters',
    emptyIcon: BadgeCheck,
    // Locked set when status filter is empty ("All" within this page).
    defaultStatuses: ['PENDING', 'REJECTED', 'SUSPENDED'],
    statusOptions: [
      { value: '', label: 'All (pending / rejected / suspended)' },
      { value: 'PENDING', label: 'Pending' },
      { value: 'REJECTED', label: 'Rejected' },
      { value: 'SUSPENDED', label: 'Suspended' },
    ],
    excludeDeleted: true,
    showAvailability: false,
  },
  active: {
    title: 'Active listeners',
    description: 'Approved listeners only. Manage presence, payouts, and profile from the detail page.',
    emptyTitle: 'No active listeners match these filters',
    emptyIcon: UserCheck,
    defaultStatuses: ['APPROVED'],
    statusOptions: null,
    excludeDeleted: true,
    showAvailability: true,
  },
};

function ExportListenersModal({ open, onClose, listParams }) {
  const toast = useToast();
  const [decryptionKey, setDecryptionKey] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  const run = async () => {
    setBusy(true);
    setError(null);
    try {
      const body = {
        ...listParams,
        decryptionKey: decryptionKey.trim() || undefined,
      };
      delete body.page;
      delete body.limit;
      if (body.availabilityEnabled === '' || body.availabilityEnabled == null) {
        delete body.availabilityEnabled;
      } else {
        body.availabilityEnabled =
          body.availabilityEnabled === true || body.availabilityEnabled === 'true';
      }
      if (body.online === '' || body.online == null) delete body.online;
      if (body.gender === '') delete body.gender;
      if (body.country === '') delete body.country;
      if (body.search === '') delete body.search;
      if (body.languages === '') delete body.languages;
      await listenersApi.exportCsv(body);
      toast.success(
        decryptionKey.trim()
          ? 'CSV downloaded with phone and bank details revealed'
          : 'CSV downloaded (phone and bank details masked)',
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
      title="Export listeners CSV"
      description="Exports the current list filters. Leave the decryption key empty for masked phone and bank details. Enter the permanent decryption key (same as Reveal phone & bank) to unmask phone and bank columns."
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={run} loading={busy}>
            <Download className="size-4" />
            Download CSV
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {error && <ErrorState error={error} compact />}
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
        <Field
          label="Decryption key (optional)"
          hint="Same permanent key as Listener detail → Reveal phone & bank. Required to reveal phone number and bank details in the CSV."
        >
          <Input
            type="password"
            name="listeners-export-decryption-key"
            autoComplete="new-password"
            data-1p-ignore="true"
            data-lpignore="true"
            data-form-type="other"
            spellCheck={false}
            value={decryptionKey}
            onChange={(e) => setDecryptionKey(e.target.value)}
            placeholder="Enter permanent decryption key to reveal phone & bank"
          />
        </Field>
        <p className="text-xs text-ink-500">
          Columns: display name, phone, status, reg date, gender, language, last seen, plus bank
          fields (account holder, account number, IFSC, bank name, UPI).
        </p>
      </div>
    </Modal>
  );
}

function RenameListenerModal({ application, onClose }) {
  const [displayName, setDisplayName] = useState(application.displayName || '');

  const mutation = useApiMutation({
    mutationFn: () =>
      listenersApi.updateDisplayName(application.id, {
        displayName: displayName.trim(),
      }),
    successMessage: 'Listener name updated',
    invalidate: [['listeners']],
    onSuccess: onClose,
  });

  const valid = displayName.trim().length >= 2 && displayName.trim().length <= 15;

  return (
    <Modal
      open
      onClose={onClose}
      title="Change listener name"
      description="Updates the public listener display name only. Does not change account login name or status."
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button
            disabled={!valid}
            loading={mutation.isPending}
            onClick={() => mutation.mutate()}
          >
            Save
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        {mutation.error && <ErrorState error={mutation.error} compact />}
        <Field label="Display name" hint="2–120 characters">
          <Input
            value={displayName}
            maxLength={15}
            autoFocus
            onChange={(e) => setDisplayName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && valid && !mutation.isPending) mutation.mutate();
            }}
          />
        </Field>
      </div>
    </Modal>
  );
}

/**
 * @param {'applications'|'active'|'pending'} [variant]
 */
export function ListenersPage({ variant = 'applications' }) {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { can } = useAuth();
  const canRename = can(P.LISTENERS_APPROVE);
  const canExport = can(P.LISTENERS_READ);
  const [renameRow, setRenameRow] = useState(null);
  const [exportOpen, setExportOpen] = useState(false);
  const [notesHistoryRow, setNotesHistoryRow] = useState(null);
  const config = PAGE_VARIANTS[variant] || PAGE_VARIANTS.applications;

  const allowedStatusValues = new Set(
    (config.statusOptions || []).map((o) => o.value).filter(Boolean),
  );
  const urlStatus = searchParams.get('status') || '';
  const initialStatus =
    config.statusOptions && allowedStatusValues.has(urlStatus) ? urlStatus : '';

  const table = useTableState({
    status: initialStatus,
    search: '',
    country: '',
    gender: '',
    languages: '',
    availabilityEnabled: '',
  });

  const listParams = {
    ...table.params,
    excludeDeleted: config.excludeDeleted ? true : undefined,
  };

  if (table.filters.status) {
    listParams.status = table.filters.status;
    delete listParams.statuses;
  } else if (config.defaultStatuses?.length === 1) {
    listParams.status = config.defaultStatuses[0];
    delete listParams.statuses;
  } else if (config.defaultStatuses?.length) {
    listParams.statuses = config.defaultStatuses.join(',');
    delete listParams.status;
  }

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: qk.listeners({ variant, ...listParams }),
    queryFn: () => listenersApi.list(listParams),
  });

  const { data: languages } = useQuery({
    queryKey: qk.languages({ active: true }),
    queryFn: () => languagesApi.list({ active: true }),
  });

  const columns = [
    {
      key: 'listener',
      header: 'Listener',
      render: (row) => (
        <div className="flex min-w-0 items-center gap-2.5">
          {row.photoUrl ? (
            <img
              src={row.photoUrl}
              alt=""
              className="size-8 shrink-0 rounded-full object-cover ring-1 ring-ink-200"
            />
          ) : (
            <div className="flex size-8 shrink-0 items-center justify-center rounded-full bg-ink-100 text-xs font-medium text-ink-500">
              {(row.displayName || '?').slice(0, 1).toUpperCase()}
            </div>
          )}
          <div className="min-w-0">
            <AdminMaskedName
              name={row.displayName}
              originalName={row.originalDisplayName}
              emptyLabel="Unnamed"
            />
            <AdminMaskedName
              name={row.user?.name || row.userId}
              originalName={row.user?.originalName}
              emptyLabel={row.userId}
              primaryClassName="truncate text-xs text-ink-500"
              originalClassName="truncate text-[10px] text-ink-400"
            />
            {row.user?.email ? (
              <p className="truncate text-xs text-ink-500">{row.user.email}</p>
            ) : null}
            {row.user?.publicId && (
              <p className="truncate font-mono text-[11px] text-ink-500">{row.user.publicId}</p>
            )}
          </div>
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (row) => (
        <div className="flex flex-wrap items-center gap-1.5">
          <StatusBadge status={row.status} />
          {row.isReopened && <Badge tone="warning">Reopened</Badge>}
          {row.isReopened && row.resubmittedAt && (
            <Badge tone="success">Details updated</Badge>
          )}
          {row.isDiscoveryDecoy && <Badge tone="warning">Fake</Badge>}
        </div>
      ),
    },
    {
      key: 'rating',
      header: 'Rating',
      render: (row) => {
        const count = Number(row.ratingCount) || 0;
        const sum = Number(row.ratingSum) || 0;
        const avg = row.avgRating;
        if (!count || avg == null) {
          return <span className="text-xs text-ink-400">No ratings</span>;
        }
        return (
          <div
            className="min-w-[7rem]"
            title={`avg = ratingSum / ratingCount → ${sum} / ${count} = ${avg}`}
          >
            <div className="flex items-center gap-1 text-sm font-medium text-ink-900">
              <Star className="size-3.5 fill-amber-400 text-amber-400" />
              <span className="tabular">{avg}</span>
              <span className="text-xs font-normal text-ink-500">({count})</span>
            </div>
            <p className="mt-0.5 text-[10px] leading-snug text-ink-500">
              {sum} ★ / {count} = {avg}
            </p>
          </div>
        );
      },
    },
    {
      key: 'bonusPreference',
      header: 'Bonus track',
      render: (row) => {
        const pref = row.bonusPreference;
        if (!pref) {
          return <span className="text-xs text-ink-400">Not set</span>;
        }
        return (
          <div className="min-w-[5.5rem]">
            <Badge tone={pref === 'DAILY' ? 'warning' : 'brand'}>{pref}</Badge>
            {row.bonusPreferenceSource ? (
              <p className="mt-0.5 text-[10px] text-ink-500">{row.bonusPreferenceSource}</p>
            ) : null}
          </div>
        );
      },
    },
    {
      key: 'adminChecks',
      header: 'Checks',
      render: (row) => (
        <div className="flex flex-col gap-1.5">
          <CheckLight done={Boolean(row.bankAccountVerified)} label="Bank account" />
          <CheckLight
            done={Boolean(row.directSoundVerified)}
            label="Direct, sound verification"
          />
          <CheckLight done={Boolean(row.panAadhaarVerified)} label="PAN Card / Aadhaar" />
          <CheckLight done={Boolean(row.nameDobVerified)} label="Name and DOB" />
        </div>
      ),
    },
    {
      key: 'gender',
      header: 'Gender',
      render: (row) => titleCase(row.gender) || '—',
    },
    {
      key: 'age',
      header: 'Age',
      render: (row) =>
        row.age != null ? (
          <span className="tabular text-ink-800">{row.age}</span>
        ) : (
          <span className="text-ink-400">—</span>
        ),
    },
    {
      key: 'dateOfBirth',
      header: 'DOB',
      render: (row) =>
        row.dateOfBirth ? (
          <span className="text-xs text-ink-700">{fmtDate(row.dateOfBirth)}</span>
        ) : (
          <span className="text-ink-400">—</span>
        ),
    },
    {
      key: 'languages',
      header: 'Languages',
      render: (row) =>
        row.languages?.length ? (
          <span className="text-xs text-ink-700">
            {row.languages.map((l) => l.name).join(', ')}
          </span>
        ) : (
          <span className="text-xs text-ink-400">—</span>
        ),
    },
    {
      key: 'country',
      header: 'Country',
      render: (row) => row.country || <span className="text-ink-400">—</span>,
    },
    {
      key: 'verificationNotes',
      header: 'Verification notes',
      render: (row) =>
        row.verificationNotes ? (
          <div
            className="min-w-0"
            onClick={(e) => e.stopPropagation()}
            onKeyDown={(e) => e.stopPropagation()}
          >
            <ClippedText
              text={row.verificationNotes}
              max={60}
              className="text-xs text-ink-700"
              title="Latest verification note"
            />
            <button
              type="button"
              className="mt-0.5 text-[11px] font-medium text-brand-600 hover:underline"
              onClick={() => setNotesHistoryRow(row)}
            >
              Show all
            </button>
          </div>
        ) : (
          <button
            type="button"
            className="text-xs text-ink-400 hover:text-brand-600 hover:underline"
            onClick={(e) => {
              e.stopPropagation();
              setNotesHistoryRow(row);
            }}
          >
            Show all
          </button>
        ),
    },
    {
      key: 'pan',
      header: 'PAN',
      render: (row) =>
        row.panNumberMasked || row.panProvided ? (
          <span className="font-mono text-xs text-ink-700">{row.panNumberMasked || '••••'}</span>
        ) : (
          <span className="text-xs text-ink-400">—</span>
        ),
    },
    {
      key: 'voice',
      header: 'Voice',
      render: (row) =>
        row.voiceNoteUrl ? (
          <Mic className="size-4 text-brand-600" title="Has voice note" />
        ) : (
          <span className="text-xs text-ink-400">—</span>
        ),
    },
    {
      key: 'submittedAt',
      header: 'Submitted',
      render: (row) => (
        <span className="text-xs text-ink-600" title={row.submittedAt}>
          {fmtRelative(row.submittedAt)}
        </span>
      ),
    },
    ...(config.showAvailability
      ? [
          {
            key: 'online',
            header: 'Online',
            render: (row) =>
              row.online ? (
                <Badge tone="success" dot>
                  online
                </Badge>
              ) : (
                <span className="text-xs text-ink-400">offline</span>
              ),
          },
          {
            key: 'lastSeenAt',
            header: 'Last seen',
            render: (row) =>
              row.lastSeenAt ? (
                <span className="text-xs text-ink-600" title={row.lastSeenAt}>
                  {fmtRelative(row.lastSeenAt)}
                </span>
              ) : (
                <span className="text-xs text-ink-400">—</span>
              ),
          },
        ]
      : []),
    ...(canRename
      ? [
          {
            key: 'actions',
            header: '',
            align: 'right',
            render: (row) => (
              <Button
                size="sm"
                variant="secondary"
                title="Change listener name"
                onClick={(e) => {
                  e.stopPropagation();
                  setRenameRow(row);
                }}
              >
                <Pencil className="size-3.5" />
                Rename
              </Button>
            ),
          },
        ]
      : []),
  ];

  return (
    <>
      <PageHeader
        title={config.title}
        description={config.description}
        actions={
          canExport ? (
            <Button variant="secondary" onClick={() => setExportOpen(true)}>
              <Download className="size-4" />
              Export CSV
            </Button>
          ) : null
        }
      />

      <Card bodyClassName="">
        <FilterBar onReset={table.isFiltered ? table.reset : undefined}>
          <Field label="Search" className="w-full sm:w-56">
            <SearchInput
              value={table.filters.search}
              onChange={(v) => table.setFilter('search', v)}
              placeholder="Name, phone, email, or user id"
            />
          </Field>

          {config.statusOptions && (
            <Field label="Status" className="w-56">
              <Select
                value={table.filters.status}
                onChange={(e) => table.setFilter('status', e.target.value)}
              >
                {config.statusOptions.map((opt) => (
                  <option key={opt.value || 'all'} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </Select>
            </Field>
          )}

          <Field label="Language" className="w-40">
            <Select
              value={table.filters.languages}
              onChange={(e) => table.setFilter('languages', e.target.value)}
            >
              <option value="">All</option>
              {(languages?.data || []).map((l) => (
                <option key={l.id} value={l.name}>
                  {l.name}
                </option>
              ))}
            </Select>
          </Field>

          <Field label="Gender" className="w-36">
            <Select
              value={table.filters.gender}
              onChange={(e) => table.setFilter('gender', e.target.value)}
            >
              <option value="">All</option>
              <option value="FEMALE">Female</option>
              <option value="MALE">Male</option>
              <option value="OTHER">Other</option>
              <option value="UNDISCLOSED">Undisclosed</option>
            </Select>
          </Field>

          {config.showAvailability && (
            <Field label="Availability" className="w-44">
              <Select
                value={table.filters.availabilityEnabled}
                onChange={(e) => table.setFilter('availabilityEnabled', e.target.value)}
              >
                <option value="">Any</option>
                <option value="true">Go-online enabled</option>
                <option value="false">Not taking calls</option>
              </Select>
            </Field>
          )}

          <Field label="Country" className="w-36">
            <SearchInput
              value={table.filters.country}
              onChange={(v) => table.setFilter('country', v)}
              placeholder="e.g. Oman, Qatar"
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
            navigate(`/listeners/${row.id}`, {
              state: {
                from: variant === 'active' ? '/active-listeners' : '/listeners',
              },
            })
          }
          emptyIcon={config.emptyIcon}
          emptyTitle={config.emptyTitle}
        />

        <Pagination
          meta={data?.meta}
          onPageChange={table.setPage}
          onLimitChange={table.changeLimit}
        />
      </Card>

      {renameRow && (
        <RenameListenerModal application={renameRow} onClose={() => setRenameRow(null)} />
      )}

      {exportOpen && (
        <ExportListenersModal
          open={exportOpen}
          onClose={() => setExportOpen(false)}
          listParams={listParams}
        />
      )}

      {notesHistoryRow && (
        <VerificationNotesHistoryModal
          applicationId={notesHistoryRow.id}
          displayName={notesHistoryRow.displayName}
          onClose={() => setNotesHistoryRow(null)}
        />
      )}
    </>
  );
}

export function ActiveListenersPage() {
  return <ListenersPage variant="active" />;
}
