import { useEffect, useState } from 'react';
import { Button } from '../../components/Button';
import {
  acceptBDSRequest,
  deleteBDSRequest,
  getBDSRequests,
} from '../../services/auth';

const STATUS_BADGE_CLASSES = {
  PENDING: 'border-amber-200 bg-amber-50 text-amber-800',
  INVITED: 'border-sky-200 bg-sky-50 text-sky-800',
  ACTIVATED: 'border-emerald-200 bg-emerald-50 text-emerald-800',
  EXPIRED: 'border-slate-300 bg-slate-100 text-slate-700',
};

const FILTERS = [
  { id: 'ALL', label: 'All' },
  { id: 'PENDING', label: 'Pending' },
  { id: 'INVITED', label: 'Invited' },
  { id: 'ACTIVATED', label: 'Activated' },
];

export function BDSRequests() {
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');
  const [filter, setFilter] = useState('ALL');
  const [processingId, setProcessingId] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  async function loadRequests() {
    setError('');
    setLoading(true);
    try {
      const data = await getBDSRequests();
      setRequests(data?.requests || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadRequests();
  }, []);

  async function handleAccept(request) {
    if (processingId) return;
    setError('');
    setFeedback('');
    setProcessingId(request.id);
    try {
      const data = await acceptBDSRequest(request.id);
      setFeedback(
        data?.message || `Invitation sent to ${request.firstName} ${request.lastName}.`
      );
      await loadRequests();
    } catch (err) {
      setError(err.message);
      await loadRequests();
    } finally {
      setProcessingId(null);
    }
  }

  async function handleConfirmDelete() {
    if (!deleteTarget || deleting) return;
    setError('');
    setFeedback('');
    setDeleting(true);
    try {
      const data = await deleteBDSRequest(deleteTarget.id);
      setFeedback(data?.message || 'BDS request deleted.');
      setDeleteTarget(null);
      await loadRequests();
    } catch (err) {
      setError(err.message);
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  }

  const filteredRequests =
    filter === 'ALL'
      ? requests
      : requests.filter((item) => item.status === filter);

  function countByStatus(status) {
    if (status === 'ALL') return requests.length;
    return requests.filter((item) => item.status === status).length;
  }

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-slate-200/80 bg-white p-5 sm:p-6">
        <div className="flex flex-col gap-4 border-b border-slate-100 pb-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <h2 className="text-lg font-bold tracking-tight text-[#213448]">
              BDS Registration Requests
            </h2>
            <p className="mt-0.5 text-sm text-[#547792]">
              Review campus coordinator applications and send 24-hour activation invitations.
            </p>
          </div>
          <div className="w-full sm:w-auto">
            <Button variant="outline" size="sm" className="sm:!w-auto" onClick={loadRequests} disabled={loading}>
              {loading ? 'Refreshing...' : 'Refresh'}
            </Button>
          </div>
        </div>

        {/* Filter Pills */}
        <div className="mt-4 flex flex-wrap gap-2">
          {FILTERS.map((item) => {
            const active = filter === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setFilter(item.id)}
                className={`min-h-[36px] rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                  active
                    ? 'bg-[#213448] text-white'
                    : 'border border-slate-200 bg-slate-50 text-[#547792] hover:bg-slate-100'
                }`}
              >
                {item.label} ({countByStatus(item.id)})
              </button>
            );
          })}
        </div>

        {error && (
          <div
            role="alert"
            className="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
          >
            {error}
          </div>
        )}

        {feedback && (
          <div
            role="status"
            className="mt-4 rounded-lg border border-[#94B4C1] bg-[#EAE0CF]/40 px-4 py-3 text-sm font-medium text-[#213448]"
          >
            {feedback}
          </div>
        )}

        {loading ? (
          <p className="mt-6 text-sm text-[#547792]">Loading BDS registration requests...</p>
        ) : filteredRequests.length === 0 ? (
          <div className="mt-6 rounded-lg border border-dashed border-slate-200 bg-slate-50 p-6 text-center text-sm text-[#547792]">
            No BDS requests match the selected filter.
          </div>
        ) : (
          <>
            {/* Desktop & Tablet Table */}
            <div className="mt-5 hidden overflow-x-auto md:block">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs font-semibold uppercase tracking-wider text-[#547792]">
                    <th className="py-3 pr-3">Applicant</th>
                    <th className="py-3 pr-3">Campus &amp; Phone</th>
                    <th className="py-3 pr-3">Submitted</th>
                    <th className="py-3 pr-3">Status</th>
                    <th className="py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredRequests.map((reqItem) => {
                    const canAccept =
                      reqItem.status === 'PENDING' || reqItem.status === 'EXPIRED';
                    const canDelete = reqItem.status !== 'ACTIVATED';
                    const isBusy = processingId === reqItem.id;

                    return (
                      <tr key={reqItem.id} className="align-middle">
                        <td className="py-3.5 pr-3">
                          <p className="font-semibold text-[#213448]">
                            {reqItem.firstName} {reqItem.lastName}
                          </p>
                          <p className="max-w-[200px] truncate text-xs text-[#547792]">
                            {reqItem.email}
                          </p>
                        </td>
                        <td className="py-3.5 pr-3">
                          <p className="font-medium text-[#213448]">{reqItem.campus}</p>
                          <p className="font-mono text-xs text-[#547792]">
                            {reqItem.phoneNumber}
                          </p>
                        </td>
                        <td className="whitespace-nowrap py-3.5 pr-3 text-xs text-[#547792]">
                          {new Date(reqItem.createdAt).toLocaleDateString()}
                        </td>
                        <td className="py-3.5 pr-3">
                          <span
                            className={`inline-flex whitespace-nowrap rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                              STATUS_BADGE_CLASSES[reqItem.status] ||
                              'border-slate-200 bg-slate-100 text-slate-700'
                            }`}
                          >
                            {reqItem.status}
                          </span>
                        </td>
                        <td className="py-3.5 text-right">
                          <div className="inline-flex flex-wrap items-center justify-end gap-2">
                            {canAccept ? (
                              <Button
                                size="sm"
                                className="!w-auto px-3"
                                loading={isBusy}
                                disabled={Boolean(processingId)}
                                onClick={() => handleAccept(reqItem)}
                              >
                                {reqItem.status === 'EXPIRED' ? 'Re-invite' : 'Accept'}
                              </Button>
                            ) : (
                              <span className="whitespace-nowrap px-2 text-xs font-medium text-[#547792]">
                                {reqItem.status === 'INVITED'
                                  ? 'Invitation Sent'
                                  : 'Account Active'}
                              </span>
                            )}
                            {canDelete && (
                              <Button
                                size="sm"
                                variant="outline"
                                className="!w-auto border-red-200 px-3 text-red-700 hover:bg-red-50"
                                disabled={Boolean(processingId) || deleting}
                                onClick={() => setDeleteTarget(reqItem)}
                              >
                                Reject
                              </Button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile Cards */}
            <div className="mt-5 space-y-3 md:hidden">
              {filteredRequests.map((reqItem) => {
                const canAccept =
                  reqItem.status === 'PENDING' || reqItem.status === 'EXPIRED';
                const canDelete = reqItem.status !== 'ACTIVATED';
                const isBusy = processingId === reqItem.id;

                return (
                  <div
                    key={reqItem.id}
                    className="space-y-3 rounded-xl border border-slate-200 p-4"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold text-[#213448]">
                          {reqItem.firstName} {reqItem.lastName}
                        </p>
                        <p className="break-all text-xs text-[#547792]">{reqItem.email}</p>
                      </div>
                      <span
                        className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                          STATUS_BADGE_CLASSES[reqItem.status] ||
                          'border-slate-200 bg-slate-100 text-slate-700'
                        }`}
                      >
                        {reqItem.status}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 gap-2 border-t border-slate-100 pt-2.5 text-xs min-[360px]:grid-cols-2">
                      <div className="min-w-0">
                        <span className="text-[#547792]">Campus: </span>
                        <span className="font-medium text-[#213448]">{reqItem.campus}</span>
                      </div>
                      <div className="min-w-0">
                        <span className="text-[#547792]">Date: </span>
                        <span className="font-medium text-[#213448]">
                          {new Date(reqItem.createdAt).toLocaleDateString()}
                        </span>
                      </div>
                      <div className="min-w-0 min-[360px]:col-span-2">
                        <span className="text-[#547792]">Phone: </span>
                        <span className="break-all font-mono text-[#213448]">
                          {reqItem.phoneNumber}
                        </span>
                      </div>
                    </div>

                    {(canAccept || canDelete) && (
                      <div className="flex flex-col gap-2 pt-1 sm:flex-row">
                        {canAccept && (
                          <Button
                            size="sm"
                            loading={isBusy}
                            disabled={Boolean(processingId)}
                            onClick={() => handleAccept(reqItem)}
                          >
                            {reqItem.status === 'EXPIRED' ? 'Re-invite' : 'Accept Request'}
                          </Button>
                        )}
                        {canDelete && (
                          <Button
                            size="sm"
                            variant="outline"
                            className="border-red-200 text-red-700 hover:bg-red-50"
                            disabled={Boolean(processingId) || deleting}
                            onClick={() => setDeleteTarget(reqItem)}
                          >
                            Reject
                          </Button>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </>
        )}
      </div>

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="reject-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#213448]/50 p-4"
        >
          <div className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-xl border border-slate-200 bg-white p-5 shadow-xl sm:p-6">
            <h3 id="reject-modal-title" className="text-base font-bold text-[#213448]">
              Reject BDS Request?
            </h3>
            <p className="mt-2 text-sm text-[#547792]">
              Are you sure you want to reject and permanently remove the BDS request from{' '}
              <span className="font-semibold text-[#213448]">
                {deleteTarget.firstName} {deleteTarget.lastName}
              </span>{' '}
              ({deleteTarget.campus})?
            </p>
            <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="sm:w-auto"
                disabled={deleting}
                onClick={() => setDeleteTarget(null)}
              >
                Cancel
              </Button>
              <Button
                type="button"
                size="sm"
                className="!bg-red-700 hover:!bg-red-800 sm:w-auto"
                loading={deleting}
                onClick={handleConfirmDelete}
              >
                Yes, Reject Request
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
