
import { useEffect, useMemo, useState } from 'react';
import { routesApi } from '../api/routesApi';

export default function RoutesPage() {
  const [routes, setRoutes] = useState([]);
  const [reps, setReps] = useState([]);
  const [history, setHistory] = useState([]);

  const [newRoute, setNewRoute] = useState('');
  const [areaInputs, setAreaInputs] = useState({});
  const [repChoice, setRepChoice] = useState({});
  const [historySearch, setHistorySearch] = useState('');

  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [loading, setLoading] = useState(false);

  const getLocalDate = () => {
    const today = new Date();
    const year = today.getFullYear();
    const month = String(today.getMonth() + 1).padStart(2, '0');
    const day = String(today.getDate()).padStart(2, '0');

    return `${year}-${month}-${day}`;
  };

  const load = async () => {
    const [routeData, repData, historyData] = await Promise.all([
      routesApi.list(),
      routesApi.salesReps(),
      routesApi.assignmentHistory(),
    ]);

    setRoutes(routeData);
    setReps(repData);
    setHistory(historyData);
  };

  useEffect(() => {
    load().catch(() => {
      setError('Could not load data from the server');
    });
  }, []);

  const run = async (action, successMessage) => {
    try {
      setError('');
      setSuccess('');
      setLoading(true);

      await action();
      await load();

      setSuccess(successMessage);
    } catch (e) {
      const msg = e.response?.data?.message;

      setError(
        Array.isArray(msg)
          ? msg.join(', ')
          : msg ?? 'Something went wrong',
      );
    } finally {
      setLoading(false);
    }
  };

  const handleCreateRoute = () => {
    if (!newRoute.trim()) {
      setError('Please enter a route name');
      return;
    }

    run(async () => {
      await routesApi.createRoute(newRoute.trim());
      setNewRoute('');
    }, 'Route created successfully');
  };

  const handleAddArea = (routeId) => {
    const areaName = areaInputs[routeId]?.trim();

    if (!areaName) {
      setError('Please enter an area name');
      return;
    }

    run(async () => {
      await routesApi.addArea(routeId, areaName);

      setAreaInputs((prev) => ({
        ...prev,
        [routeId]: '',
      }));
    }, 'Area added successfully');
  };

  const handleAssign = (routeId) => {
    const salesRepId = Number(repChoice[routeId]);

    if (!salesRepId) {
      setError('Please select a Sales Rep');
      return;
    }

    run(async () => {
      await routesApi.assign(routeId, salesRepId, getLocalDate());

      setRepChoice((prev) => ({
        ...prev,
        [routeId]: '',
      }));
    }, 'Sales Rep assigned successfully');
  };

  const handleUnassign = (routeId) => {
    run(async () => {
      await routesApi.unassign(routeId, getLocalDate());
    }, 'Sales Rep unassigned successfully');
  };

  const filteredHistory = useMemo(() => {
    const search = historySearch.trim().toLowerCase();

    if (!search) return history;

    return history.filter((item) =>
      [
        item.route_name,
        item.sales_rep_name,
        item.assignment_status,
        String(item.route_id),
      ]
        .join(' ')
        .toLowerCase()
        .includes(search),
    );
  }, [history, historySearch]);

  const formatDate = (date) => {
    if (!date) return '—';

    const [year, month, day] = String(date).slice(0, 10).split('-');

    return `${day}/${month}/${year}`;
  };

  return (
    <div className="max-w-6xl space-y-6 p-4">
      <div>
        <h1 className="text-xl font-bold text-slate-800">
          Route Management
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Create routes, manage areas, and assign Sales Reps.
        </p>
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {success && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
          {success}
        </div>
      )}

      {/* Create Route */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="mb-3 text-base font-semibold text-slate-800">
          Create New Route
        </h2>

        <div className="flex flex-col gap-2 sm:flex-row">
          <input
            value={newRoute}
            onChange={(e) => setNewRoute(e.target.value)}
            placeholder="Enter route name"
            className="min-w-0 flex-1 rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-500"
          />

          <button
            type="button"
            disabled={loading}
            onClick={handleCreateRoute}
            className="rounded-xl bg-blue-600 px-5 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
          >
            Create Route
          </button>
        </div>
      </section>

      {/* Existing Routes */}
      <section>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-base font-semibold text-slate-800">
            Existing Routes
          </h2>

          <span className="text-sm text-slate-500">
            {routes.length} routes
          </span>
        </div>

        {routes.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
            No routes have been created yet.
          </div>
        ) : (
          <div className="space-y-4">
            {routes.map((r) => (
              <div
                key={r.route_id}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
              >
                {/* Route Heading */}
                <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-lg font-bold text-slate-800">
                      {r.route_name}
                    </h3>
                    <p className="text-xs text-slate-500">
                      Route ID: {r.route_id}
                    </p>
                  </div>

                  <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-medium text-blue-700">
                    {r.area?.length ?? 0} areas
                  </span>
                </div>

                {/* Areas */}
                <div className="mb-4">
                  <p className="mb-2 text-sm font-medium text-slate-700">
                    Areas
                  </p>

                  <div className="flex flex-wrap gap-2">
                    {r.area?.length > 0 ? (
                      r.area.map((a) => (
                        <span
                          key={a.area_id}
                          className="rounded-lg bg-slate-100 px-3 py-1.5 text-xs text-slate-700"
                        >
                          {a.area_name}
                        </span>
                      ))
                    ) : (
                      <span className="text-sm text-slate-400">
                        No areas added yet
                      </span>
                    )}
                  </div>
                </div>

                {/* Add Area */}
                <div className="mb-5 flex flex-col gap-2 sm:flex-row">
                  <input
                    placeholder="Enter new area name"
                    value={areaInputs[r.route_id] ?? ''}
                    onChange={(e) =>
                      setAreaInputs((prev) => ({
                        ...prev,
                        [r.route_id]: e.target.value,
                      }))
                    }
                    className="min-w-0 flex-1 rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-500"
                  />

                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => handleAddArea(r.route_id)}
                    className="rounded-xl bg-slate-800 px-4 py-2 text-sm font-medium text-white hover:bg-slate-900 disabled:opacity-50"
                  >
                    Add Area
                  </button>
                </div>

                {/* Sales Rep Assignment */}
                <div className="border-t border-slate-100 pt-4">
                  <p className="mb-2 text-sm font-medium text-slate-700">
                    Sales Rep Assignment
                  </p>

                  {r.sales_rep_id ? (
                    <div className="mb-3 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-slate-50 p-3">
                      <div>
                        <p className="text-sm font-semibold text-slate-800">
                          {r.sales_rep_name}
                        </p>

                        <p className="mt-1 text-xs text-slate-500">
                          Assigned from: {formatDate(r.assigned_from)}
                        </p>

                        <span className="mt-2 inline-block rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-medium text-emerald-700">
                          {r.sales_rep_status}
                        </span>
                      </div>

                      <button
                        type="button"
                        disabled={loading}
                        onClick={() => handleUnassign(r.route_id)}
                        className="rounded-xl border border-red-200 px-4 py-2 text-sm font-medium text-red-600 hover:bg-red-50 disabled:opacity-50"
                      >
                        Unassign
                      </button>
                    </div>
                  ) : (
                    <p className="mb-3 text-sm text-slate-500">
                      No Sales Rep assigned to this route.
                    </p>
                  )}

                  <div className="flex flex-col gap-2 sm:flex-row">
                    <select
                      value={repChoice[r.route_id] ?? ''}
                      onChange={(e) =>
                        setRepChoice((prev) => ({
                          ...prev,
                          [r.route_id]: e.target.value,
                        }))
                      }
                      className="min-w-0 flex-1 rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-blue-500"
                    >
                      <option value="">Select Sales Rep</option>

                      {reps.map((rep) => (
                        <option
                          key={rep.user_id}
                          value={rep.user_id}
                        >
                          {rep.full_name} ({rep.status})
                        </option>
                      ))}
                    </select>

                    <button
                      type="button"
                      disabled={loading || !repChoice[r.route_id]}
                      onClick={() => handleAssign(r.route_id)}
                      className="rounded-xl bg-blue-600 px-5 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      Assign Sales Rep
                    </button>
                  </div>

                  {reps.length === 0 && (
                    <p className="mt-2 text-xs text-amber-600">
                      No eligible Sales Reps are available.
                    </p>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Assignment History */}
      
    </div>
  );
}