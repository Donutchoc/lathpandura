
import { useEffect, useState } from 'react';
import axios from 'axios';
import {
  Activity,
  Search,
  User,
  Clock,
  FileText,
  RefreshCw,
} from 'lucide-react';

const ActivityLogs = () => {
  const [activities, setActivities] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [searchTerm, setSearchTerm] = useState('');

  useEffect(() => {
    fetchActivities();
  }, []);

  const fetchActivities = async () => {
    try {
      setLoading(true);
      setError('');

      const token = sessionStorage.getItem('idms_access_token');

      const response = await axios.get(
        'http://localhost:3000/dashboard/recent-activities',
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      setActivities(response.data.activities || []);
    } catch (err) {
      console.error('Failed to load activity logs:', err);
      setError(
        err.response?.data?.message ||
        'Failed to load activity logs.'
      );
    } finally {
      setLoading(false);
    }
  };

  const filteredActivities = activities.filter((item) => {
    const search = searchTerm.toLowerCase();

    return (
      (item.actorName || '').toLowerCase().includes(search) ||
      (item.action || '').toLowerCase().includes(search) ||
      (item.entityType || '').toLowerCase().includes(search) ||
      (item.entityLabel || '').toLowerCase().includes(search)
    );
  });

  const getActionStyle = (action) => {
    if (action?.includes('CREATE') || action?.includes('ADD')) {
      return 'bg-green-100 text-green-700';
    }

    if (action?.includes('UPDATE') || action?.includes('EDIT')) {
      return 'bg-blue-100 text-blue-700';
    }

    if (action?.includes('DELETE') || action?.includes('DEACTIVATE')) {
      return 'bg-red-100 text-red-700';
    }

    return 'bg-slate-100 text-slate-700';
  };

  const formatDate = (date) => {
    if (!date) return 'N/A';

    return new Date(date).toLocaleString();
  };

  return (
    <div className="space-y-6">

      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <Activity className="text-blue-600" size={24} />
            <h1 className="text-2xl font-bold text-slate-800">
              Activity Logs
            </h1>
          </div>

          <p className="text-sm text-slate-500 mt-1">
            Monitor and review system activities performed by users.
          </p>
        </div>

        <button
          onClick={fetchActivities}
          className="flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-blue-600 text-white hover:bg-blue-700 transition"
        >
          <RefreshCw size={16} />
          Refresh
        </button>
      </div>

      {/* Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-slate-500">
                Total Activities
              </p>

              <h2 className="text-3xl font-bold text-slate-800 mt-2">
                {activities.length}
              </h2>
            </div>

            <div className="p-3 rounded-xl bg-blue-100 text-blue-600">
              <Activity size={24} />
            </div>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-slate-500">
                Unique Users
              </p>

              <h2 className="text-3xl font-bold text-slate-800 mt-2">
                {new Set(
                  activities.map((item) => item.actorUserId)
                ).size}
              </h2>
            </div>

            <div className="p-3 rounded-xl bg-purple-100 text-purple-600">
              <User size={24} />
            </div>
          </div>
        </div>
      </div>

      {/* Search */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
        <div className="relative">
          <Search
            size={18}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
          />

          <input
            type="text"
            placeholder="Search by user, action or entity..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-10 pr-4 py-3 border border-slate-200 rounded-lg outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>
      </div>

      {/* Activity Table */}
      <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">

        <div className="p-5 border-b border-slate-200">
          <h2 className="text-lg font-semibold text-slate-800">
            Recent System Activities
          </h2>

          <p className="text-sm text-slate-500 mt-1">
            Latest recorded activities in the system.
          </p>
        </div>

        {loading ? (
          <div className="p-10 text-center text-slate-500">
            Loading activity logs...
          </div>
        ) : error ? (
          <div className="p-10 text-center text-red-500">
            {error}
          </div>
        ) : filteredActivities.length === 0 ? (
          <div className="p-10 text-center text-slate-500">
            <FileText size={32} className="mx-auto mb-3 text-slate-300" />
            No activity records found.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-5 py-4 font-semibold">User</th>
                  <th className="px-5 py-4 font-semibold">Action</th>
                  <th className="px-5 py-4 font-semibold">Entity</th>
                  <th className="px-5 py-4 font-semibold">Details</th>
                  <th className="px-5 py-4 font-semibold">Date & Time</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100">
                {filteredActivities.map((item) => (
                  <tr
                    key={item.auditId}
                    className="hover:bg-slate-50 transition"
                  >
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-full bg-blue-100 text-blue-600 flex items-center justify-center">
                          <User size={17} />
                        </div>

                        <div>
                          <p className="font-medium text-slate-800">
                            {item.actorName || 'Unknown User'}
                          </p>

                          <p className="text-xs text-slate-400">
                            ID: {item.actorUserId || 'N/A'}
                          </p>
                        </div>
                      </div>
                    </td>

                    <td className="px-5 py-4">
                      <span className={`px-3 py-1 rounded-full text-xs font-semibold ${getActionStyle(item.action)}`}>
                        {item.action || 'N/A'}
                      </span>
                    </td>

                    <td className="px-5 py-4">
                      <p className="font-medium text-slate-700">
                        {item.entityType || 'N/A'}
                      </p>

                      <p className="text-xs text-slate-400">
                        {item.entityLabel || ''}
                      </p>
                    </td>

                    <td className="px-5 py-4 text-slate-500 max-w-xs">
                      {item.details
                        ? JSON.stringify(item.details)
                        : 'No additional details'}
                    </td>

                    <td className="px-5 py-4">
                      <div className="flex items-center gap-2 text-slate-500">
                        <Clock size={15} />

                        <span className="whitespace-nowrap">
                          {formatDate(item.createdAt)}
                        </span>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="px-5 py-4 border-t border-slate-200 text-sm text-slate-500">
          Showing {filteredActivities.length} of {activities.length} activities
        </div>
      </div>
    </div>
  );
};

export default ActivityLogs;
