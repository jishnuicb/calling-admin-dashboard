import { useEffect, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Megaphone, Pencil, Plus, Trash2 } from 'lucide-react';
import { announcementsApi } from '../api/endpoints';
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
  Modal,
  PageHeader,
  Select,
  Textarea,
  Toggle,
} from '../components/ui';
import { useTableState } from '../hooks/useTableState';
import { fmtDateTime } from '../lib/format';

const DEFAULT_TZ = 'Asia/Kolkata';

function toLocalInput(value) {
  if (!value) return '';
  return String(value).slice(0, 16);
}

function splitDateTime(value) {
  const v = toLocalInput(value);
  if (!v || !v.includes('T')) return { date: '', time: '' };
  const [date, time] = v.split('T');
  return { date: date || '', time: (time || '').slice(0, 5) };
}

function joinDateTime(date, time) {
  if (!date) return '';
  return `${date}T${time || '00:00'}`;
}

/** Separate date + time inputs with an explicit Done control (native datetime-local pickers often have no OK). */
function DateTimeFields({ label, value, onChange }) {
  const { date, time } = splitDateTime(value);
  const [draftDate, setDraftDate] = useState(date);
  const [draftTime, setDraftTime] = useState(time || '00:00');
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) {
      setDraftDate(date);
      setDraftTime(time || '00:00');
    }
  }, [date, time, open]);

  const display = value ? `${date || '—'} ${time || '00:00'}` : 'Pick date & time';

  const close = (e) => {
    e?.preventDefault?.();
    e?.stopPropagation?.();
    setOpen(false);
  };

  const apply = (e) => {
    e?.preventDefault?.();
    e?.stopPropagation?.();
    if (!draftDate) return;
    onChange(joinDateTime(draftDate, draftTime || '00:00'));
    setOpen(false);
  };

  return (
    // Do not wrap in <Field>/<label> — clicks on Done/Cancel would re-activate the toggle.
    <div className="block">
      <span className="mb-1.5 block text-sm font-medium text-ink-700">{label}</span>
      <div className="relative">
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="flex w-full items-center justify-between rounded-lg border border-ink-200 bg-white px-3 py-2 text-left text-sm text-ink-900 shadow-sm hover:border-ink-300"
        >
          <span className={value ? 'tabular' : 'text-ink-400'}>{display}</span>
          <span className="text-xs text-ink-500">{open ? 'Close' : 'Change'}</span>
        </button>
        {open && (
          <div
            className="absolute left-0 right-0 z-30 mt-1.5 rounded-xl border border-ink-200 bg-white p-3 shadow-lg"
            onMouseDown={(e) => e.stopPropagation()}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="grid gap-2 sm:grid-cols-2">
              <div className="block text-xs font-medium text-ink-600">
                Date
                <Input
                  type="date"
                  className="mt-1"
                  value={draftDate}
                  onChange={(e) => {
                    const next = e.target.value;
                    setDraftDate(next);
                    // Apply immediately so native calendar clicks that dismiss the panel still persist.
                    if (next) onChange(joinDateTime(next, draftTime || '00:00'));
                  }}
                />
              </div>
              <div className="block text-xs font-medium text-ink-600">
                Time
                <Input
                  type="time"
                  className="mt-1"
                  value={draftTime}
                  onChange={(e) => {
                    const next = e.target.value || '00:00';
                    setDraftTime(next);
                    if (draftDate) onChange(joinDateTime(draftDate, next));
                  }}
                />
              </div>
            </div>
            <div className="mt-3 flex justify-end gap-2">
              <Button type="button" size="sm" variant="secondary" onClick={close}>
                Cancel
              </Button>
              <Button type="button" size="sm" disabled={!draftDate} onClick={apply}>
                Done
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function AnnouncementFormModal({ open, onClose, row }) {
  const editing = Boolean(row);
  const [form, setForm] = useState({
    code: '',
    version: '1',
    type: 'info',
    audience: 'caller',
    title: '',
    description: '',
    startAt: '',
    endAt: '',
    timezone: DEFAULT_TZ,
    enabled: false,
  });

  useEffect(() => {
    if (!open) return;
    if (row) {
      setForm({
        code: row.code || '',
        version: row.version || '1',
        type: row.type || 'info',
        audience: row.audience || 'caller',
        title: row.title || '',
        description: row.description || '',
        startAt: toLocalInput(row.startAtLocal || row.startAt),
        endAt: toLocalInput(row.endAtLocal || row.endAt),
        timezone: row.timezone || DEFAULT_TZ,
        enabled: row.enabled === true,
      });
    } else {
      setForm({
        code: '',
        version: '1',
        type: 'info',
        audience: 'caller',
        title: '',
        description: '',
        startAt: '',
        endAt: '',
        timezone: DEFAULT_TZ,
        enabled: false,
      });
    }
  }, [open, row]);

  const mutation = useApiMutation({
    mutationFn: (body) =>
      editing ? announcementsApi.update(row.id, body) : announcementsApi.create(body),
    successMessage: editing ? 'Announcement updated' : 'Announcement created',
    invalidate: [['announcements']],
    onSuccess: onClose,
  });

  const canSave =
    form.code.trim().length >= 2 &&
    form.title.trim().length >= 2 &&
    form.description.trim().length >= 1 &&
    form.startAt &&
    form.endAt;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editing ? 'Edit announcement' : 'Create announcement'}
      description="Multiple announcements can be enabled at once. Each appears on GET /app/settings while enabled and inside its start/end window."
      size="lg"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button
            loading={mutation.isPending}
            disabled={!canSave}
            onClick={() =>
              mutation.mutate({
                code: form.code.trim(),
                version: form.version.trim() || '1',
                type: form.type,
                audience: form.audience,
                title: form.title.trim(),
                description: form.description.trim(),
                startAt: form.startAt,
                endAt: form.endAt,
                timezone: form.timezone || DEFAULT_TZ,
                enabled: form.enabled,
              })
            }
          >
            {editing ? 'Save' : 'Create'}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {mutation.error && <ErrorState error={mutation.error} compact />}
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Code" required hint="Public id, e.g. welcome_peak_hours_2026_03">
            <Input
              value={form.code}
              maxLength={80}
              placeholder="welcome_peak_hours_2026_03"
              onChange={(e) => setForm((f) => ({ ...f, code: e.target.value }))}
            />
          </Field>
          <Field label="Version" required>
            <Input
              value={form.version}
              maxLength={40}
              onChange={(e) => setForm((f) => ({ ...f, version: e.target.value }))}
            />
          </Field>
          <Field label="Type" required>
            <Select
              value={form.type}
              onChange={(e) => setForm((f) => ({ ...f, type: e.target.value }))}
            >
              <option value="info">info</option>
              <option value="alert">alert</option>
            </Select>
          </Field>
          <Field label="Audience" required>
            <Select
              value={form.audience}
              onChange={(e) => setForm((f) => ({ ...f, audience: e.target.value }))}
            >
              <option value="caller">Callers</option>
              <option value="listener">Listeners</option>
              <option value="both">Both</option>
            </Select>
          </Field>
        </div>
        <Field label="Title" required>
          <Input
            value={form.title}
            maxLength={200}
            placeholder="A note from BlaBlaa"
            onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
          />
        </Field>
        <Field label="Description" required>
          <Textarea
            rows={4}
            value={form.description}
            maxLength={10000}
            onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
          />
        </Field>
        <div className="grid gap-3 sm:grid-cols-2">
          <DateTimeFields
            label="Start (IST)"
            value={form.startAt}
            onChange={(startAt) => setForm((f) => ({ ...f, startAt }))}
          />
          <DateTimeFields
            label="End (IST)"
            value={form.endAt}
            onChange={(endAt) => setForm((f) => ({ ...f, endAt }))}
          />
        </div>
        <div className="flex items-center justify-between rounded-lg border border-ink-100 px-3 py-2">
          <div>
            <p className="text-sm font-medium text-ink-800">Enabled</p>
            <p className="text-xs text-ink-500">
              Shown in the app when enabled and the current time is inside the start/end window.
            </p>
          </div>
          <Toggle
            checked={form.enabled}
            onChange={(enabled) => setForm((f) => ({ ...f, enabled }))}
          />
        </div>
      </div>
    </Modal>
  );
}

export function AnnouncementsPage() {
  const { can } = useAuth();
  const writable = can(P.ANNOUNCEMENTS_WRITE);
  const table = useTableState({ search: '', enabled: '', audience: '', type: '' });
  const [createOpen, setCreateOpen] = useState(false);
  const [editing, setEditing] = useState(null);

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: qk.announcements(table.params),
    queryFn: () => announcementsApi.list(table.params),
  });

  const toggleMutation = useApiMutation({
    mutationFn: ({ id, enabled }) => announcementsApi.update(id, { enabled }),
    successMessage: (row) => (row?.enabled ? 'Announcement enabled' : 'Announcement disabled'),
    invalidate: [['announcements']],
  });

  const removeMutation = useApiMutation({
    mutationFn: (id) => announcementsApi.remove(id),
    successMessage: 'Announcement deleted',
    invalidate: [['announcements']],
  });

  const rows = data?.data || [];

  const columns = useMemo(
    () => [
      {
        key: 'code',
        header: 'Code / title',
        render: (row) => (
          <div className="min-w-0">
            <p className="font-mono text-xs text-ink-600">{row.code}</p>
            <p className="truncate font-medium text-ink-900">{row.title}</p>
            <p className="text-[11px] text-ink-500">v{row.version}</p>
          </div>
        ),
      },
      {
        key: 'type',
        header: 'Type',
        render: (row) => (
          <Badge tone={row.type === 'alert' ? 'warning' : 'info'}>{row.type}</Badge>
        ),
      },
      {
        key: 'audience',
        header: 'Audience',
        render: (row) => <span className="text-sm capitalize text-ink-700">{row.audience}</span>,
      },
      {
        key: 'window',
        header: 'Window (IST)',
        render: (row) => (
          <div className="text-xs text-ink-600">
            <p>{fmtDateTime(row.startAt)}</p>
            <p>→ {fmtDateTime(row.endAt)}</p>
          </div>
        ),
      },
      {
        key: 'enabled',
        header: 'Status',
        render: (row) => (
          <div className="flex flex-col gap-1">
            <Badge tone={row.enabled ? 'success' : 'neutral'}>
              {row.enabled ? 'Enabled' : 'Disabled'}
            </Badge>
            {row.activeNow && <Badge tone="brand">Live now</Badge>}
          </div>
        ),
      },
      {
        key: 'actions',
        header: '',
        render: (row) => (
          <div className="flex justify-end gap-1" onClick={(e) => e.stopPropagation()}>
            {writable && (
              <Toggle
                checked={row.enabled}
                disabled={toggleMutation.isPending}
                onChange={(enabled) => toggleMutation.mutate({ id: row.id, enabled })}
              />
            )}
            {writable && (
              <Button size="sm" variant="ghost" onClick={() => setEditing(row)}>
                <Pencil className="size-4" />
              </Button>
            )}
            {writable && (
              <Button
                size="sm"
                variant="ghost"
                onClick={() => {
                  if (window.confirm(`Delete announcement “${row.code}”?`)) {
                    removeMutation.mutate(row.id);
                  }
                }}
              >
                <Trash2 className="size-4 text-rose-600" />
              </Button>
            )}
          </div>
        ),
      },
    ],
    [writable, toggleMutation.isPending],
  );

  return (
    <>
      <PageHeader
        title="Announcements"
        description="Info/alert boxes for the app. GET /app/settings returns all announcements that are enabled and inside their schedule (plus legacy announcement for the first)."
        actions={
          writable ? (
            <Button onClick={() => setCreateOpen(true)}>
              <Plus className="size-4" />
              New announcement
            </Button>
          ) : null
        }
      />

      <Card bodyClassName="">
        <FilterBar onReset={table.isFiltered ? table.reset : undefined}>
          <Field label="Search" className="w-full sm:w-56">
            <Input
              value={table.filters.search}
              onChange={(e) => table.setFilter('search', e.target.value)}
              placeholder="Code or title"
            />
          </Field>
          <Field label="Audience" className="w-40">
            <Select
              value={table.filters.audience}
              onChange={(e) => table.setFilter('audience', e.target.value)}
            >
              <option value="">All</option>
              <option value="caller">Callers</option>
              <option value="listener">Listeners</option>
              <option value="both">Both</option>
            </Select>
          </Field>
          <Field label="Type" className="w-36">
            <Select
              value={table.filters.type}
              onChange={(e) => table.setFilter('type', e.target.value)}
            >
              <option value="">All</option>
              <option value="info">info</option>
              <option value="alert">alert</option>
            </Select>
          </Field>
          <Field label="Enabled" className="w-36">
            <Select
              value={table.filters.enabled}
              onChange={(e) => table.setFilter('enabled', e.target.value)}
            >
              <option value="">All</option>
              <option value="true">Enabled</option>
              <option value="false">Disabled</option>
            </Select>
          </Field>
        </FilterBar>

        {error ? (
          <div className="p-4">
            <ErrorState error={error} onRetry={refetch} />
          </div>
        ) : (
          <DataTable
            columns={columns}
            rows={rows}
            loading={isLoading}
            emptyTitle="No announcements yet"
            emptyDescription="Create an info or alert announcement for callers or listeners."
            emptyIcon={Megaphone}
            onRowClick={writable ? (r) => setEditing(r) : undefined}
          />
        )}

        <Pagination
          meta={data?.meta}
          onPageChange={table.setPage}
          onLimitChange={table.changeLimit}
        />
      </Card>

      <AnnouncementFormModal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        row={null}
      />
      <AnnouncementFormModal
        open={Boolean(editing)}
        onClose={() => setEditing(null)}
        row={editing}
      />
    </>
  );
}
