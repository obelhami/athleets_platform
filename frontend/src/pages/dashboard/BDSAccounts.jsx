import { useEffect, useState } from 'react';
import { Button } from '../../components/Button';
import { getBDSAccounts } from '../../services/auth';

export function BDSAccounts() {
  const [accounts, setAccounts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  async function loadAccounts() {
    setError('');
    setLoading(true);
    try {
      const data = await getBDSAccounts();
      setAccounts(data?.accounts || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAccounts();
  }, []);

  return (
    <div className="rounded-2xl border border-slate-200/80 bg-white p-5 sm:p-6">
      <div className="flex flex-col gap-3 border-b border-slate-100 pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h2 className="text-lg font-bold tracking-tight text-[#213448]">
            Approved BDS Coordinators
          </h2>
          <p className="mt-0.5 text-sm text-[#547792]">
            Active Bureau des Sports administrators across 1337 campuses.
          </p>
        </div>
        <div className="w-full sm:w-auto">
          <Button variant="outline" size="sm" className="sm:!w-auto" onClick={loadAccounts} disabled={loading}>
            {loading ? 'Refreshing...' : 'Refresh'}
          </Button>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          {error}
        </div>
      )}

      {loading ? (
        <p className="mt-6 text-sm text-[#547792]">Loading BDS accounts...</p>
      ) : accounts.length === 0 ? (
        <div className="mt-6 rounded-lg border border-dashed border-slate-200 bg-slate-50 p-6 text-center text-sm text-[#547792]">
          No approved BDS administrator accounts found yet.
        </div>
      ) : (
        <>
          <div className="mt-5 hidden overflow-x-auto md:block">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-semibold uppercase tracking-wider text-[#547792]">
                  <th className="py-3 pr-3">Coordinator</th>
                  <th className="py-3 pr-3">Campus &amp; Phone</th>
                  <th className="py-3 pr-3">Tournaments</th>
                  <th className="py-3 pr-3">Status</th>
                  <th className="py-3">Joined</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {accounts.map((acc) => (
                  <tr key={acc.id}>
                    <td className="py-3.5 pr-3">
                      <p className="font-semibold text-[#213448]">
                        {acc.firstName} {acc.lastName}
                      </p>
                      <p className="max-w-[200px] truncate text-xs text-[#547792]">
                        {acc.email}
                      </p>
                    </td>
                    <td className="py-3.5 pr-3">
                      <p className="font-medium text-[#213448]">{acc.campus || '—'}</p>
                      <p className="font-mono text-xs text-[#547792]">
                        {acc.phoneNumber || '—'}
                      </p>
                    </td>
                    <td className="py-3.5 pr-3 font-medium text-[#213448]">
                      {acc._count?.managedTournaments ?? 0}
                    </td>
                    <td className="py-3.5 pr-3">
                      <span
                        className={`inline-flex whitespace-nowrap rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                          acc.status === 'ACTIVE'
                            ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                            : 'border-amber-200 bg-amber-50 text-amber-800'
                        }`}
                      >
                        {acc.status}
                      </span>
                    </td>
                    <td className="whitespace-nowrap py-3.5 text-xs text-[#547792]">
                      {new Date(acc.createdAt).toLocaleDateString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="mt-5 space-y-3 md:hidden">
            {accounts.map((acc) => (
              <div
                key={acc.id}
                className="space-y-2.5 rounded-xl border border-slate-200 p-4"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-[#213448]">
                      {acc.firstName} {acc.lastName}
                    </p>
                    <p className="break-all text-xs text-[#547792]">{acc.email}</p>
                  </div>
                  <span
                    className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                      acc.status === 'ACTIVE'
                        ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                        : 'border-amber-200 bg-amber-50 text-amber-800'
                    }`}
                  >
                    {acc.status}
                  </span>
                </div>
                <div className="grid grid-cols-1 gap-2 border-t border-slate-100 pt-2 text-xs min-[360px]:grid-cols-2">
                  <div className="min-w-0">
                    <span className="text-[#547792]">Campus: </span>
                    <span className="font-medium text-[#213448]">{acc.campus || '—'}</span>
                  </div>
                  <div className="min-w-0">
                    <span className="text-[#547792]">Tournaments: </span>
                    <span className="font-medium text-[#213448]">
                      {acc._count?.managedTournaments ?? 0}
                    </span>
                  </div>
                  <div className="min-w-0 min-[360px]:col-span-2">
                    <span className="text-[#547792]">Phone: </span>
                    <span className="break-all font-mono text-[#213448]">
                      {acc.phoneNumber || '—'}
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
