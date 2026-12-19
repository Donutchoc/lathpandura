
import { useEffect, useMemo, useState } from 'react';
import { Search, RefreshCw, History } from 'lucide-react';
import { routesApi } from '../api/routesApi';

export default function AssignmentHistoryPage() {
  const [history, setHistory] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadHistory = async () => {
    try {
      setError('');
      setLoading(true);
      const data = await routesApi.assignmentHistory();
      setHistory(data);
    } catch (e) {
      setError(
        e.response?.data?.message ||
        'Could not load assignment history.',
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadHistory();
  }, []);

  const filteredHistory = useMemo(() => {
    const value = search.trim().toLowerCase();

    if (!value) return history;

    return history.filter((item) =>
      [
        item.route_name,
        item.sales_rep_name,
        item.assignment_status,
        String(item.route_id),
      ]
        .join(' ')
        .toLowerCase()
        .includes(value),
    );
  }, [history, search]);

  const formatDate = (date) => {
    if (!date) return '—';

    const [year, month, day] = String(date).slice(0, 10).split('-');

    return `${day}/${month}/${year}`;
  };

  const currentCount = history.filter(
    (item) => item.assignment_status === 'CURRENT',
  ).length;

  const completedCount = history.length - currentCount;

  return (
    <div className="space-y-5 p-4">
      {/* Page Heading */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-800">
            Assignment History
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Track current and previous Sales Rep route assignments.
          </p>
        </div>

        <button
          type="button"
          onClick={loadHistory}
          disabled={loading}
          className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 shadow-sm hover:bg-slate-50 disabled:opacity-50"
        >
          <RefreshCw
            size={15}
            className={loading ? 'animate-spin' : ''}
          />
          Refresh
        </button>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-sm text-slate-500">Total Assignments</p>
          <p className="mt-2 text-2xl font-bold text-slate-800">
            {history.length}
          </p>
        </div>

        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/50 p-5 shadow-sm">
          <p className="text-sm text-emerald-700">Current Assignments</p>
          <p className="mt-2 text-2xl font-bold text-emerald-700">
            {currentCount}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-sm text-slate-500">Completed Assignments</p>
          <p className="mt-2 text-2xl font-bold text-slate-800">
            {completedCount}
          </p>
        </div>
      </div>

      {/* History Table */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-semibold text-slate-800">
              Assignment Records
            </h3>
            <p className="mt-1 text-xs text-slate-500">
              {filteredHistory.length} records found
            </p>
          </div>

          <div className="relative w-full sm:w-72">
            <Search
              size={16}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search route or Sales Rep..."
              className="w-full rounded-xl border border-slate-300 py-2 pl-9 pr-3 text-sm outline-none focus:border-blue-500"
            />
          </div>
        </div>

        {error && (
          <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}

        {loading ? (
          <div className="py-12 text-center text-sm text-slate-500">
            Loading assignment history...
          </div>
        ) : filteredHistory.length === 0 ? (
          <div className="flex flex-col items-center py-12 text-center">
            <History size={30} className="mb-3 text-slate-300" />
            <p className="text-sm font-medium text-slate-600">
              {history.length === 0
                ? 'No assignment records available.'
                : 'No matching assignments found.'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[700px] text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
                  <th className="px-4 py-3 font-semibold">Route</th>
                  <th className="px-4 py-3 font-semibold">Sales Rep</th>
                  <th className="px-4 py-3 font-semibold">Assigned From</th>
                  <th className="px-4 py-3 font-semibold">Assigned To</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                </tr>
              </thead>

              <tbody>
                {filteredHistory.map((item) => (
                  <tr
                    key={item.route_assignment_id}
                    className="border-b border-slate-100 last:border-0 hover:bg-slate-50"
                  >
                    <td className="px-4 py-3 font-medium text-slate-800">
                      {item.route_name}
                      <p className="mt-1 text-xs text-slate-400">
                        ID: {item.route_id}
                      </p>
                    </td>

                    <td className="px-4 py-3 text-slate-700">
                      {item.sales_rep_name}
                    </td>

                    <td className="px-4 py-3 text-slate-600">
                      {formatDate(item.assigned_from)}
                    </td>

                    <td className="px-4 py-3 text-slate-600">
                      {formatDate(item.assigned_to)}
                    </td>

                    <td className="px-4 py-3">
                      {item.assignment_status === 'CURRENT' ? (
                        <span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-medium text-emerald-700">
                          Current
                        </span>
                      ) : (
                        <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-600">
                          Completed
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
