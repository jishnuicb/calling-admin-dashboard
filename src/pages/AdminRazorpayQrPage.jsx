import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ExternalLink, QrCode, Share2 } from 'lucide-react';
import { adminRazorpayQrApi, usersApi } from '../api/endpoints';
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
  SearchInput,
  Select,
} from '../components/ui';
import { useDebounced, useTableState } from '../hooks/useTableState';
import { fmtDateTime, fmtMoney, fmtTokens, shortId } from '../lib/format';

const STATUS_TONE = {
  ACTIVE: 'info',
  CREDITED: 'success',
  CLOSED: 'neutral',
  FAILED: 'danger',
};

function whatsappShareUrl(row) {
  const lines = [
    'Please pay using this Razorpay UPI QR (any amount):',
    row.imageUrl || '',
    row.name ? `Ref: ${row.name}` : '',
    row.qrCodeId ? `QR id: ${row.qrCodeId}` : '',
  ].filter(Boolean);
  return `https://wa.me/?text=${encodeURIComponent(lines.join('\n'))}`;
}

function CreateQrModal({ open, onClose, onCreated }) {
  const [form, setForm] = useState({
    name: 'Admin QR payment',
    description: '',
  });

  const mutation = useApiMutation({
    mutationFn: (body) => adminRazorpayQrApi.create(body),
    successMessage: 'Razorpay QR created',
    invalidate: [['razorpay-qr']],
    onSuccess: (result) => {
      onCreated?.(result);
      onClose();
    },
  });

  useEffect(() => {
    if (open) {
      setForm({ name: 'Admin QR payment', description: '' });
    }
  }, [open]);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Create open-amount Razorpay QR"
      description="No fixed amount — the payer chooses how much. Status updates via webhook only; tokens are not credited until you record the payment. (Razorpay open QRs do not auto-expire.)"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button
            onClick={() =>
              mutation.mutate({
                name: form.name.trim(),
                description: form.description.trim() || null,
              })
            }
            loading={mutation.isPending}
            disabled={form.name.trim().length < 2}
          >
            Create QR
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {mutation.error && <ErrorState error={mutation.error} compact />}
        <Field label="Label" required>
          <Input
            value={form.name}
            maxLength={80}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
          />
        </Field>
        <Field label="Description" hint="Optional — shown on Razorpay side.">
          <Input
            value={form.description}
            maxLength={512}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
          />
        </Field>
      </div>
    </Modal>
  );
}

function MarkCreditedModal({ open, onClose, row, onCredited }) {
  const [amountPaid, setAmountPaid] = useState('');
  const [razorpayPaymentId, setRazorpayPaymentId] = useState('');
  const [paidAtLocal, setPaidAtLocal] = useState('');
  const [note, setNote] = useState('');

  useEffect(() => {
    if (open && row) {
      setAmountPaid(row.amountPaid != null ? String(row.amountPaid) : '');
      setRazorpayPaymentId(row.razorpayPaymentId || '');
      setPaidAtLocal('');
      setNote('');
    }
  }, [open, row]);

  const mutation = useApiMutation({
    mutationFn: (body) => adminRazorpayQrApi.markCredited(row.id, body),
    successMessage: 'QR marked as CREDITED',
    invalidate: [['razorpay-qr']],
    onSuccess: (result) => {
      onCredited?.(result);
      onClose();
    },
  });

  const canSubmit = Number(amountPaid) > 0;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Mark as credited"
      description="Use when the user paid an older QR (or webhook never arrived). This only sets status to CREDITED — you still need “Add to payments” to put it in payment history and credit tokens."
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button
            onClick={() => {
              const body = {
                amountPaid: Number(amountPaid),
                razorpayPaymentId: razorpayPaymentId.trim() || null,
                note: note.trim() || null,
              };
              if (paidAtLocal.trim()) {
                const d = new Date(paidAtLocal);
                if (!Number.isNaN(d.getTime())) body.paidAt = d.toISOString();
              }
              mutation.mutate(body);
            }}
            loading={mutation.isPending}
            disabled={!canSubmit}
          >
            Mark credited
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {mutation.error && <ErrorState error={mutation.error} compact />}
        <Field label="Amount paid (INR)" required hint="Enter what the customer actually paid.">
          <Input
            type="number"
            min={0.01}
            step="0.01"
            value={amountPaid}
            onChange={(e) => setAmountPaid(e.target.value)}
          />
        </Field>
        <Field label="Razorpay payment id" hint="Optional — from Razorpay dashboard / UTR reference.">
          <Input
            value={razorpayPaymentId}
            maxLength={120}
            placeholder="pay_…"
            onChange={(e) => setRazorpayPaymentId(e.target.value)}
          />
        </Field>
        <Field label="Paid at" hint="Optional — leave blank to use now (local time).">
          <Input
            type="datetime-local"
            value={paidAtLocal}
            onChange={(e) => setPaidAtLocal(e.target.value)}
          />
        </Field>
        <Field label="Note">
          <Input
            value={note}
            maxLength={500}
            placeholder="e.g. Paid on previous QR shared earlier"
            onChange={(e) => setNote(e.target.value)}
          />
        </Field>
      </div>
    </Modal>
  );
}

function RecordPaymentModal({ open, onClose, row }) {
  const [userSearch, setUserSearch] = useState('');
  const debouncedUserSearch = useDebounced(userSearch, 350);
  const [selectedUser, setSelectedUser] = useState(null);
  const [amount, setAmount] = useState('');
  const [tokens, setTokens] = useState('');
  const [bonusTokens, setBonusTokens] = useState('0');
  const [note, setNote] = useState('');

  useEffect(() => {
    if (open && row) {
      setUserSearch('');
      setSelectedUser(null);
      setAmount(row.amountPaid != null ? String(row.amountPaid) : '');
      setTokens('');
      setBonusTokens('0');
      setNote('');
    }
  }, [open, row]);

  const userResults = useQuery({
    queryKey: ['users', 'admin-qr-record-search', debouncedUserSearch],
    queryFn: () => usersApi.list({ search: debouncedUserSearch, limit: 10, page: 1 }),
    enabled: open && debouncedUserSearch.trim().length >= 2 && !selectedUser,
  });

  const mutation = useApiMutation({
    mutationFn: (body) => adminRazorpayQrApi.recordPayment(row.id, body),
    successMessage: 'Payment recorded and tokens credited',
    invalidate: [['razorpay-qr'], ['payments']],
    onSuccess: onClose,
  });

  const foundUsers = userResults.data?.data || [];
  const canSubmit =
    selectedUser &&
    Number(amount) > 0 &&
    Number(tokens) >= 1 &&
    Number(bonusTokens) >= 0;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Add to payments list"
      description="Creates a SUCCESS payment (gateway ADMIN_RAZORPAY_QR) and credits the user’s wallet with the tokens you enter. Nothing is automatic from the webhook."
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button
            onClick={() =>
              mutation.mutate({
                userId: selectedUser.id,
                amount: Number(amount),
                tokens: Math.floor(Number(tokens)),
                bonusTokens: Math.floor(Number(bonusTokens) || 0),
                note: note.trim() || null,
              })
            }
            loading={mutation.isPending}
            disabled={!canSubmit}
          >
            Record & credit
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {mutation.error && <ErrorState error={mutation.error} compact />}

        {row?.amountPaid != null && (
          <p className="rounded-lg bg-ink-50 px-3 py-2 text-xs text-ink-600">
            Amount paid on QR (IST webhook):{' '}
            <span className="font-medium text-ink-900">
              {fmtMoney(row.amountPaid, row.currency || 'INR')}
            </span>
            {row.paidAt ? ` · ${fmtDateTime(row.paidAt)}` : ''}
          </p>
        )}

        <div className="relative">
          <Field label="User" required hint="Search by name, mobile, or email.">
            <Input
              placeholder="Name, mobile, or email…"
              value={selectedUser ? selectedUser.label : userSearch}
              onChange={(e) => {
                setSelectedUser(null);
                setUserSearch(e.target.value);
              }}
            />
          </Field>
          {!selectedUser && debouncedUserSearch.trim().length >= 2 && (
            <div className="absolute left-0 right-0 z-20 mt-1 max-h-48 overflow-auto rounded-lg border border-ink-200 bg-white shadow-lg">
              {userResults.isFetching && (
                <p className="px-3 py-2 text-xs text-ink-500">Searching…</p>
              )}
              {!userResults.isFetching && foundUsers.length === 0 && (
                <p className="px-3 py-2 text-xs text-ink-500">No users matched.</p>
              )}
              {foundUsers.map((u) => {
                const contact = u.mobile || u.email || shortId(u.id);
                const label = `${u.name || 'User'} · ${contact}`;
                return (
                  <button
                    key={u.id}
                    type="button"
                    className="block w-full px-3 py-2 text-left text-sm hover:bg-ink-50"
                    onClick={() => {
                      setSelectedUser({ id: u.id, label });
                      setUserSearch('');
                    }}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="grid grid-cols-2 gap-3">
          <Field label="Amount (INR)" required>
            <Input
              type="number"
              min={0.01}
              step="0.01"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
            />
          </Field>
          <Field label="Tokens to grant" required>
            <Input
              type="number"
              min={1}
              step="1"
              value={tokens}
              onChange={(e) => setTokens(e.target.value)}
            />
          </Field>
          <Field label="Bonus tokens">
            <Input
              type="number"
              min={0}
              step="1"
              value={bonusTokens}
              onChange={(e) => setBonusTokens(e.target.value)}
            />
          </Field>
          <Field label="Note">
            <Input value={note} maxLength={500} onChange={(e) => setNote(e.target.value)} />
          </Field>
        </div>
      </div>
    </Modal>
  );
}

function QrDetailPanel({ id, onRecord, onMarkCredited }) {
  const { data, error, isLoading, refetch } = useQuery({
    queryKey: qk.razorpayQr(id),
    queryFn: () => adminRazorpayQrApi.get(id),
    enabled: Boolean(id),
    refetchInterval: (query) => {
      const status = query.state.data?.status;
      return status === 'ACTIVE' ? 5000 : false;
    },
  });

  const closeMutation = useApiMutation({
    mutationFn: () => adminRazorpayQrApi.close(id),
    successMessage: 'QR closed',
    invalidate: [['razorpay-qr']],
  });

  if (!id) {
    return (
      <Card title="QR detail">
        <p className="text-sm text-ink-500">Select a QR from the list to view status and share.</p>
      </Card>
    );
  }

  if (isLoading) {
    return (
      <Card title="QR detail">
        <p className="text-sm text-ink-500">Loading…</p>
      </Card>
    );
  }

  if (error) {
    return (
      <Card title="QR detail">
        <ErrorState error={error} onRetry={refetch} />
      </Card>
    );
  }

  const row = data;
  const canMarkCredited = (row.status === 'ACTIVE' || row.status === 'FAILED') && !row.recorded;
  const canRecord = row.status === 'CREDITED' && !row.recorded;

  return (
    <Card
      title={row.name}
      description={`Status updates in IST via webhook. Auto-refresh while ACTIVE. If they paid an old QR, mark credited manually, then add to payments.`}
      actions={
        <div className="flex flex-wrap gap-2">
          {row.imageUrl && (
            <Button
              variant="secondary"
              onClick={() => window.open(whatsappShareUrl(row), '_blank', 'noopener,noreferrer')}
            >
              <Share2 className="size-4" />
              Share WhatsApp
            </Button>
          )}
          {row.status === 'ACTIVE' && (
            <Button
              variant="secondary"
              loading={closeMutation.isPending}
              onClick={() => closeMutation.mutate()}
            >
              Close QR
            </Button>
          )}
          {canMarkCredited && (
            <Button variant="secondary" onClick={() => onMarkCredited(row)}>
              Mark as credited
            </Button>
          )}
          {canRecord && (
            <Button onClick={() => onRecord(row)}>
              Add to payments
            </Button>
          )}
        </div>
      }
    >
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone={STATUS_TONE[row.status] || 'neutral'}>{row.status}</Badge>
          {row.creditedManually && <Badge tone="info">Marked manually</Badge>}
          {row.recorded && <Badge tone="success">Recorded in payments</Badge>}
        </div>

        {row.imageUrl ? (
          <div className="flex justify-center rounded-xl border border-ink-100 bg-white p-4">
            <img
              src={row.imageUrl}
              alt="Razorpay UPI QR"
              className="max-h-64 w-auto object-contain"
            />
          </div>
        ) : (
          <p className="text-sm text-ink-500">No image URL from Razorpay.</p>
        )}

        <dl className="grid gap-3 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-xs text-ink-500">Created (IST)</dt>
            <dd className="font-medium text-ink-900">{fmtDateTime(row.createdAt)}</dd>
          </div>
          <div>
            <dt className="text-xs text-ink-500">Paid (IST)</dt>
            <dd className="font-medium text-ink-900">
              {row.paidAt ? fmtDateTime(row.paidAt) : '—'}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-ink-500">Amount paid</dt>
            <dd className="font-medium text-ink-900">
              {row.amountPaid != null ? fmtMoney(row.amountPaid, row.currency) : '—'}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-ink-500">Expires (IST)</dt>
            <dd className="font-medium text-ink-900">
              {row.closeBy ? fmtDateTime(row.closeBy) : '—'}
            </dd>
          </div>
          <div className="sm:col-span-2">
            <dt className="text-xs text-ink-500">Razorpay QR id</dt>
            <dd className="break-all font-mono text-xs text-ink-700">{row.qrCodeId}</dd>
          </div>
          {row.razorpayPaymentId && (
            <div className="sm:col-span-2">
              <dt className="text-xs text-ink-500">Razorpay payment id</dt>
              <dd className="break-all font-mono text-xs text-ink-700">{row.razorpayPaymentId}</dd>
            </div>
          )}
          {row.failureReason && (
            <div className="sm:col-span-2">
              <dt className="text-xs text-ink-500">Failure</dt>
              <dd className="text-rose-700">{row.failureReason}</dd>
            </div>
          )}
          {row.paymentTransaction && (
            <div className="sm:col-span-2 rounded-lg border border-emerald-100 bg-emerald-50/60 p-3">
              <p className="text-xs font-medium text-emerald-800">Recorded payment</p>
              <p className="mt-1 text-sm text-ink-800">
                <Link
                  className="font-medium text-brand-700 hover:underline"
                  to={`/payments/${row.paymentTransaction.id}`}
                >
                  {row.paymentTransaction.transactionRef}
                </Link>
                {' · '}
                {fmtMoney(row.paymentTransaction.amount)}
                {' · '}
                {fmtTokens(row.paymentTransaction.tokens)}
                {row.paymentTransaction.bonusTokens > 0
                  ? ` + ${fmtTokens(row.paymentTransaction.bonusTokens)} bonus`
                  : ''}
              </p>
            </div>
          )}
        </dl>

        {row.imageUrl && (
          <a
            href={row.imageUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 text-xs font-medium text-brand-700 hover:underline"
          >
            Open QR image <ExternalLink className="size-3.5" />
          </a>
        )}
      </div>
    </Card>
  );
}

export function AdminRazorpayQrPage() {
  const { can } = useAuth();
  const writable = can(P.PAYMENTS_READ);
  const table = useTableState({ status: '', search: '' });
  const [createOpen, setCreateOpen] = useState(false);
  const [selectedId, setSelectedId] = useState(null);
  const [recordRow, setRecordRow] = useState(null);
  const [markCreditedRow, setMarkCreditedRow] = useState(null);

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: qk.razorpayQrs(table.params),
    queryFn: () => adminRazorpayQrApi.list(table.params),
    refetchInterval: 8000,
  });

  const rows = data?.data || [];

  const columns = useMemo(
    () => [
      {
        key: 'name',
        header: 'Label',
        render: (row) => (
          <button
            type="button"
            className="text-left font-medium text-ink-900 hover:text-brand-700"
            onClick={() => setSelectedId(row.id)}
          >
            {row.name}
          </button>
        ),
      },
      {
        key: 'status',
        header: 'Status',
        render: (row) => (
          <div className="flex flex-col gap-1">
            <Badge tone={STATUS_TONE[row.status] || 'neutral'}>{row.status}</Badge>
            {row.creditedManually && !row.recorded && (
              <span className="text-[11px] text-sky-700">Marked manually</span>
            )}
            {row.recorded && <span className="text-[11px] text-emerald-700">In payments</span>}
          </div>
        ),
      },
      {
        key: 'amount',
        header: 'Paid',
        align: 'right',
        render: (row) =>
          row.amountPaid != null ? (
            <span className="font-medium">{fmtMoney(row.amountPaid, row.currency)}</span>
          ) : (
            <span className="text-ink-400">—</span>
          ),
      },
      {
        key: 'createdAt',
        header: 'Created (IST)',
        render: (row) => <span className="text-xs text-ink-600">{fmtDateTime(row.createdAt)}</span>,
      },
      {
        key: 'paidAt',
        header: 'Paid (IST)',
        render: (row) =>
          row.paidAt ? (
            <span className="text-xs text-ink-600">{fmtDateTime(row.paidAt)}</span>
          ) : (
            <span className="text-xs text-ink-400">—</span>
          ),
      },
      {
        key: 'actions',
        header: '',
        render: (row) => (
          <div className="flex justify-end gap-1">
            {row.imageUrl && (
              <Button
                size="sm"
                variant="ghost"
                title="Share on WhatsApp"
                onClick={(e) => {
                  e.stopPropagation();
                  window.open(whatsappShareUrl(row), '_blank', 'noopener,noreferrer');
                }}
              >
                <Share2 className="size-4" />
              </Button>
            )}
            <Button size="sm" variant="secondary" onClick={() => setSelectedId(row.id)}>
              Open
            </Button>
          </div>
        ),
      },
    ],
    [],
  );

  return (
    <>
      <PageHeader
        title="Razorpay QR"
        description="Create an open-amount UPI QR, share on WhatsApp, watch webhook status (IST), then add the payment with tokens. If they paid an older QR, mark credited manually first."
        actions={
          writable ? (
            <Button onClick={() => setCreateOpen(true)}>
              <QrCode className="size-4" />
              Create QR
            </Button>
          ) : null
        }
      />

      <div className="grid gap-4 xl:grid-cols-5">
        <div className="xl:col-span-3">
          <Card bodyClassName="">
            <FilterBar onReset={table.isFiltered ? table.reset : undefined}>
              <Field label="Search" className="w-full sm:w-56">
                <SearchInput
                  value={table.filters.search}
                  onChange={(v) => table.setFilter('search', v)}
                  placeholder="Label or QR id"
                />
              </Field>
              <Field label="Status" className="w-44">
                <Select
                  value={table.filters.status}
                  onChange={(e) => table.setFilter('status', e.target.value)}
                >
                  <option value="">All</option>
                  {['ACTIVE', 'CREDITED', 'CLOSED', 'FAILED'].map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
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
                onRowClick={(row) => setSelectedId(row.id)}
                emptyTitle="No admin Razorpay QRs yet"
                emptyDescription="Create an open-amount QR to share with a user."
              />
            )}

            <Pagination
              meta={data?.meta}
              onPageChange={table.setPage}
              onLimitChange={table.changeLimit}
            />
          </Card>
        </div>

        <div className="xl:col-span-2">
          <QrDetailPanel
            id={selectedId}
            onRecord={setRecordRow}
            onMarkCredited={setMarkCreditedRow}
          />
        </div>
      </div>

      <CreateQrModal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        onCreated={(row) => {
          if (row?.id) setSelectedId(row.id);
        }}
      />
      <MarkCreditedModal
        open={Boolean(markCreditedRow)}
        onClose={() => setMarkCreditedRow(null)}
        row={markCreditedRow}
        onCredited={(row) => {
          if (row?.id) setSelectedId(row.id);
          // Offer record step immediately after manual credit.
          if (row?.status === 'CREDITED' && !row.recorded) setRecordRow(row);
        }}
      />
      <RecordPaymentModal
        open={Boolean(recordRow)}
        onClose={() => setRecordRow(null)}
        row={recordRow}
      />
    </>
  );
}
