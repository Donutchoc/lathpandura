import { useEffect, useState } from 'react';
import { routesApi } from '../api/routesApi';

export default function RoutesPage() {
  const [routes, setRoutes] = useState<any[]>([]);
  const [reps, setReps] = useState<any[]>([]);
  const [newRoute, setNewRoute] = useState('');
  const [areaInputs, setAreaInputs] = useState<Record<string, string>>({});
  const [repChoice, setRepChoice] = useState<Record<string, string>>({});
  const [error, setError] = useState('');

  const load = async () => {
    setRoutes(await routesApi.list());
    setReps(await routesApi.salesReps());
  };

  useEffect(() => {
    load().catch(() => setError('Could not load data from the server'));
  }, []);

  // Runs an action, reloads the list, and shows any error message from the backend
  const run = async (action: () => Promise<any>) => {
    try {
      setError('');
      await action();
      await load();
    } catch (e: any) {
      const msg = e.response?.data?.message;
      setError(Array.isArray(msg) ? msg.join(', ') : msg ?? 'Something went wrong');
    }
  };

  return (
    <div style={{ padding: 20, maxWidth: 700 }}>
      <h2>Routes &amp; Areas</h2>
      {error && <p style={{ color: 'red' }}>{error}</p>}

      <div style={{ marginBottom: 16 }}>
        <input
          value={newRoute}
          onChange={(e) => setNewRoute(e.target.value)}
          placeholder="Route name"
        />
        <button
          onClick={() =>
            run(async () => {
              await routesApi.createRoute(newRoute);
              setNewRoute('');
            })
          }
        >
          Create route
        </button>
      </div>

      {routes.map((r) => (
        <div
          key={r.route_id}
          style={{ border: '1px solid #ccc', borderRadius: 6, margin: '12px 0', padding: 12 }}
        >
          <h3>{r.route_name}</h3>
          <p>Sales rep: {r.sales_rep_name ?? 'Unassigned'}</p>
          <p>
            Areas:{' '}
            {r.area.map((a: any) => a.area_name).join(', ') || 'none yet'}
          </p>

          <div style={{ marginBottom: 8 }}>
            <input
              placeholder="New area"
              value={areaInputs[r.route_id] ?? ''}
              onChange={(e) =>
                setAreaInputs({ ...areaInputs, [r.route_id]: e.target.value })
              }
            />
            <button
              onClick={() =>
                run(async () => {
                  await routesApi.addArea(r.route_id, areaInputs[r.route_id]);
                  setAreaInputs({ ...areaInputs, [r.route_id]: '' });
                })
              }
            >
              Add area
            </button>
          </div>

          <div>
            <select
              value={repChoice[r.route_id] ?? ''}
              onChange={(e) =>
                setRepChoice({ ...repChoice, [r.route_id]: e.target.value })
              }
            >
              <option value="">Select sales rep</option>
              {reps.map((u) => (
                <option key={u.user_id} value={u.user_id}>
                  {u.full_name}
                </option>
              ))}
            </select>
            <button
              onClick={() =>
                run(() =>
                  routesApi.assign(
                    r.route_id,
                    Number(repChoice[r.route_id]),
                    new Date().toISOString().slice(0, 10),
                  ),
                )
              }
            >
              Assign
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}