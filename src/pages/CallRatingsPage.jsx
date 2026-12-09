import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Pencil, Plus, Star, Trash2 } from 'lucide-react';
import { callsApi } from '../api/endpoints';
import { qk } from '../api/queryKeys';
import { useApiMutation } from '../hooks/useApiMutation';
import { useAuth } from '../auth/AuthContext';
import { P } from '../auth/permissions';
import { ClippedText } from '../components/ClippedText';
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
  Textarea,
} from '../components/ui';
import { useTableState } from '../hooks/useTableState';
import { fmtDateTime, fmtDuration, shortId, titleCase } from '../lib/format';

const STAR_OPTIONS = [
  { value: '', label: 'Any stars' },
  { value: '5', label: '5 stars' },
  { value: '4', label: '4 stars' },
  { value: '3', label: '3 stars' },
  { value: '2', label: '2 stars' },
  { value: '1', label: '1 star' },
];

function RatingFormFields({ stars, setStars, comment, setComment }) {
  return (
    <div className="space-y-4">
      <Field label="Stars" required>
        <Select value={String(stars)} onChange={(e) => setStars(Number(e.target.value))}>
          {[5, 4, 3, 2, 1].map((n) => (
            <option key={n} value={n}>
              {n} / 5
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Comment" hint="Optional free-text note (max 1000 chars).">
        <Textarea
          rows={3}
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          placeholder="Optional comment"
          maxLength={1000}
        />
      </Field>
    </div>
  );
}

function EditRatingModal({ rating, onClose }) {
  const [stars, setStars] = useState(rating.stars);
  const [comment, setComment] = useState(rating.comment || '');

  const mutation = useApiMutation({
    mutationFn: () =>
      callsApi.updateRating(rating.id, {
        stars,
        comment,
      }),
    successMessage: 'Rating updated',
    invalidate: [['calls']],
    onSuccess: onClose,
  });

  return (
    <Modal
      open
      onClose={onClose}
      title="Edit rating"
      description="Star changes update the listener’s average rating."
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={() => mutation.mutate()} loading={mutation.isPending}>
            Save
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {mutation.error && <ErrorState error={mutation.error} compact />}
        <p className="text-xs text-ink-500">
          Call {shortId(rating.callSessionId)} · Listener{' '}
          {rating.listener?.name || shortId(rating.listenerId)}
        </p>
        <RatingFormFields
          stars={stars}
          setStars={setStars}
          comment={comment}
          setComment={setComment}
        />
      </div>
    </Modal>
  );
}

function AddRatingModal({ onClose }) {
  const [callSessionId, setCallSessionId] = useState('');
  const [stars, setStars] = useState(5);
  const [comment, setComment] = useState('');

  const mutation = useApiMutation({
    mutationFn: () =>
      callsApi.createRating(callSessionId.trim(), {
        stars,
        comment,
      }),
    successMessage: 'Rating added',
    invalidate: [['calls']],
    onSuccess: onClose,
  });

  return (
    <Modal
      open
      onClose={onClose}
      title="Add rating for a call"
      description="Creates a caller→listener rating on an existing call session. One rating per call."
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button
            onClick={() => mutation.mutate()}
            loading={mutation.isPending}
            disabled={!callSessionId.trim()}
          >
            Add rating
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {mutation.error && <ErrorState error={mutation.error} compact />}
        <Field label="Call session ID" required hint="UUID from the Calls page.">
          <Input
            value={callSessionId}
            onChange={(e) => setCallSessionId(e.target.value)}
            placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"
          />
        </Field>
        <RatingFormFields
          stars={stars}
          setStars={setStars}
          comment={comment}
          setComment={setComment}
        />
      </div>
    </Modal>
  );
}

function DeleteRatingModal({ rating, onClose }) {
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
      description="This removes the rating and adjusts the listener’s average."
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
      <div className="space-y-3">
        {mutation.error && <ErrorState error={mutation.error} compact />}
        <p className="text-sm text-ink-700">
          {rating.stars}/5 from {rating.caller?.name || shortId(rating.callerId)} →{' '}
          {rating.listener?.name || shortId(rating.listenerId)}
        </p>
        {rating.comment ? (
          <p className="rounded-lg bg-ink-50 px-3 py-2 text-sm text-ink-600">{rating.comment}</p>
        ) : null}
      </div>
    </Modal>
  );
}

export function CallRatingsPage() {
  const { can } = useAuth();
  const canWrite = can(P.CALLS_TERMINATE);
  const [editRow, setEditRow] = useState(null);
  const [deleteRow, setDeleteRow] = useState(null);
  const [addOpen, setAddOpen] = useState(false);

  const table = useTableState({
    search: '',
    stars: '',
    from: '',
    to: '',
    callerId: '',
    listenerId: '',
  });

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: qk.callRatings(table.params),
    queryFn: () => callsApi.listRatings(table.params),
  });

  const columns = [
    {
      key: 'stars',
      header: 'Stars',
      render: (row) => (
        <span className="inline-flex items-center gap-1 text-sm font-semibold tabular text-ink-900">
          <Star className="size-3.5 fill-amber-400 text-amber-400" />
          {row.stars}/5
        </span>
      ),
    },
    {
      key: 'caller',
      header: 'Caller (rated by)',
      render: (row) => (
        <div className="min-w-0">
          <p className="truncate text-sm text-ink-900">{row.caller?.name || shortId(row.callerId)}</p>
          <p className="truncate font-mono text-[11px] text-ink-500">
            {row.caller?.mobile || shortId(row.callerId)}
          </p>
        </div>
      ),
    },
    {
      key: 'listener',
      header: 'Listener',
      render: (row) => (
        <div className="min-w-0">
          <p className="truncate text-sm text-ink-900">
            {row.listener?.name || shortId(row.listenerId)}
          </p>
          <p className="truncate font-mono text-[11px] text-ink-500">
            {row.listener?.mobile || shortId(row.listenerId)}
          </p>
        </div>
      ),
    },
    {
      key: 'call',
      header: 'Call',
      render: (row) => (
        <div className="min-w-0">
          <Link
            to={`/calls/${row.callSessionId}`}
            className="font-mono text-xs text-brand-700 hover:underline"
          >
            {shortId(row.callSessionId)}
          </Link>
          <p className="text-[11px] text-ink-500">
            {row.call?.status ? titleCase(row.call.status) : '—'}
            {row.call?.durationSeconds != null
              ? ` · ${fmtDuration(row.call.durationSeconds)}`
              : ''}
          </p>
        </div>
      ),
    },
    {
      key: 'comment',
      header: 'Comment',
      render: (row) =>
        row.comment ? (
          <ClippedText text={row.comment} max={80} className="text-sm text-ink-700" title="Comment" />
        ) : (
          <span className="text-ink-400">—</span>
        ),
    },
    {
      key: 'tags',
      header: 'Tags',
      render: (row) =>
        Array.isArray(row.feedbackTags) && row.feedbackTags.length ? (
          <div className="flex max-w-[10rem] flex-wrap gap-1">
            {row.feedbackTags.slice(0, 2).map((tag) => (
              <Badge key={tag} tone="neutral">
                {titleCase(String(tag).replace(/_/g, ' '))}
              </Badge>
            ))}
            {row.feedbackTags.length > 2 ? (
              <Badge tone="neutral">+{row.feedbackTags.length - 2}</Badge>
            ) : null}
          </div>
        ) : (
          <span className="text-ink-400">—</span>
        ),
    },
    {
      key: 'createdAt',
      header: 'Rated at',
      render: (row) => (
        <span className="whitespace-nowrap text-sm text-ink-600">{fmtDateTime(row.createdAt)}</span>
      ),
    },
    ...(canWrite
      ? [
          {
            key: 'actions',
            header: '',
            render: (row) => (
              <div className="flex items-center justify-end gap-1">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={(e) => {
                    e.stopPropagation();
                    setEditRow(row);
                  }}
                  aria-label="Edit rating"
                >
                  <Pencil className="size-3.5" />
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={(e) => {
                    e.stopPropagation();
                    setDeleteRow(row);
                  }}
                  aria-label="Delete rating"
                >
                  <Trash2 className="size-3.5 text-red-600" />
                </Button>
              </div>
            ),
          },
        ]
      : []),
  ];

  return (
    <>
      <PageHeader
        title="Call ratings"
        description="Every caller rating: who rated, which listener, which call, stars and comments. Edit or delete updates the listener average."
        actions={
          canWrite ? (
            <Button onClick={() => setAddOpen(true)}>
              <Plus className="size-4" />
              Add rating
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
              placeholder="Name, mobile, comment, call id…"
            />
          </Field>
          <Field label="Stars" className="w-36">
            <Select
              value={table.filters.stars}
              onChange={(e) => table.setFilter('stars', e.target.value)}
            >
              {STAR_OPTIONS.map((o) => (
                <option key={o.value || 'any'} value={o.value}>
                  {o.label}
                </option>
              ))}
            </Select>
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
          rows={data?.data || []}
          loading={isLoading}
          error={error}
          onRetry={refetch}
          emptyIcon={Star}
          emptyTitle="No ratings yet"
          emptyDescription="Caller ratings will appear here after calls are rated."
        />

        <Pagination
          meta={data?.meta}
          onPageChange={table.setPage}
          onLimitChange={table.changeLimit}
        />
      </Card>

      {addOpen && <AddRatingModal onClose={() => setAddOpen(false)} />}
      {editRow && <EditRatingModal rating={editRow} onClose={() => setEditRow(null)} />}
      {deleteRow && <DeleteRatingModal rating={deleteRow} onClose={() => setDeleteRow(null)} />}
    </>
  );
}
