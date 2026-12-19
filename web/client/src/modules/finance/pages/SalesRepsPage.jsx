
import { useEffect, useMemo, useState } from 'react';
import {
  Search,
  RefreshCw,
  Users,
  UserCheck,
  UserX,
  AlertCircle,
  Route,
} from 'lucide-react';
import { routesApi } from '../api/routesApi';

export default function SalesRepsPage() {
  const [reps, setReps] = useState([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadSalesReps = async () => {
    try {
      setLoading(true);
      setError('');
      const data = await routesApi.salesRepOverview();
      setReps(data);
    } catch (err) {
      setError(
        err.response?.data?.message ||
        'Unable to load Sales Representatives.'
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSalesReps();
  }, []);

  const filteredReps = useMemo(() => {
    return reps.filter((rep) => {
      const matchesSearch =
        rep.full_name.toLowerCase().includes(search.toLowerCase()) ||
        rep.email.toLowerCase().includes(search.toLowerCase());

      const matchesStatus =
        statusFilter === 'ALL' || rep.status === statusFilter;

      return matchesSearch && matchesStatus;
    });
  }, [reps, search, statusFilter]);

  const activeCount = reps.filter((r) => r.status === 'ACTIVE').length;
  const inactiveCount = reps.filter((r) => r.status === 'INACTIVE').length;
  const suspendedCount = reps.filter((r) => r.status === 'SUSPENDED').length;

  const statusStyle = {
    ACTIVE: 'bg-emerald-50 text-emerald-700 border-emerald-100',
    INACTIVE: 'bg-slate-100 text-slate-600 border-slate-200',
    SUSPENDED: 'bg-red-50 text-red-700 border-red-100',
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Sales Representatives
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            View Sales Representatives and their current route assignments.
          </p>
        </div>

        <button
          onClick={loadSalesReps}
          disabled={loading}
          className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50 disabled:opacity-50"
        >
          <RefreshCw size={16} className={loading ? 'animate-spin' : ''} />
          Refresh
        </button>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard
          title="Total Representatives"
          value={reps.length}
          icon={Users}
        />
        <StatCard
          title="Active"
          value={activeCount}
          icon={UserCheck}
        />
        <StatCard
          title="Inactive / Suspended"
          value={inactiveCount + suspendedCount}
          icon={UserX}
        />
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex flex-col gap-3 sm:flex-row">
          <div className="relative flex-1">
            <Search
              size={18}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by name or email..."
              className="w-full rounded-xl border border-slate-200 py-2.5 pl-10 pr-4 text-sm outline-none transition focus:border-blue-400 focus:ring-2 focus:ring-blue-100"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm outline-none focus:border-blue-400"
          >
            <option value="ALL">All statuses</option>
            <option value="ACTIVE">Active</option>
            <option value="INACTIVE">Inactive</option>
            <option value="SUSPENDED">Suspended</option>
          </select>
        </div>
      </div>

      {error && (
        <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          <AlertCircle size={18} />
          {error}
        </div>
      )}

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-100 px-5 py-4">
          <h2 className="font-bold text-slate-800">Representative List</h2>
          <p className="mt-1 text-xs text-slate-500">
            {filteredReps.length} representative(s) found
          </p>
        </div>

        {loading ? (
          <div className="p-10 text-center text-sm text-slate-500">
            Loading Sales Representatives...
          </div>
        ) : filteredReps.length === 0 ? (
          <div className="p-12 text-center">
            <Users className="mx-auto mb-3 text-slate-300" size={36} />
            <p className="font-semibold text-slate-700">
              No Sales Representatives found
            </p>
            <p className="mt-1 text-sm text-slate-500">
              Try changing your search or status filter.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-5 py-4">Representative</th>
                  <th className="px-5 py-4">Email</th>
                  <th className="px-5 py-4">Assigned Routes</th>
                  <th className="px-5 py-4">Assigned From</th>
                  <th className="px-5 py-4">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredReps.map((rep) => (
                  <tr key={rep.user_id} className="transition hover:bg-slate-50">
                    <td className="px-5 py-4 font-semibold text-slate-800">
                      {rep.full_name}
                    </td>
                    <td className="px-5 py-4 text-slate-600">
                      {rep.email}
                    </td>
                    <td className="px-5 py-4">
                      {rep.assigned_routes?.length > 0 ? (
                        <div className="flex flex-wrap gap-2">
                          {rep.assigned_routes.map((route) => (
                            <span
                              key={route.route_id}
                              className="rounded-lg border border-blue-100 bg-blue-50 px-2.5 py-1 text-xs font-medium text-blue-700"
                            >
                              {route.route_name}
                            </span>
                          ))}
                        </div>
                      ) : (
                        <span className="text-sm text-slate-400">Not assigned</span>
                      )}
                    </td>
                    <td className="px-5 py-4 text-slate-600">
                      {rep.assigned_from
                        ? new Date(rep.assigned_from).toLocaleDateString()
                        : '—'}
                    </td>
                    <td className="px-5 py-4">
                      <span
                        className={`rounded-full border px-3 py-1 text-xs font-semibold ${
                          statusStyle[rep.status] ||
                          'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {rep.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

function StatCard({ title, value, icon: Icon }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium text-slate-500">{title}</p>
        <div className="rounded-xl bg-blue-50 p-2.5 text-blue-600">
          <Icon size={19} />
        </div>
      </div>
      <p className="mt-3 text-2xl font-bold text-slate-900">{value}</p>
    </div>
  );
}
