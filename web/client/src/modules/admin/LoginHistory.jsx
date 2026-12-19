
import { useEffect, useState } from 'react';
import axios from 'axios';
import {
  History,
  Search,
  Clock,
  CheckCircle,
  XCircle,
  LogOut,
} from 'lucide-react';

const LoginHistory = () => {
  const [loginHistory, setLoginHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [searchTerm, setSearchTerm] = useState('');

  useEffect(() => {
    const fetchLoginHistory = async () => {
      try {
        const token = sessionStorage.getItem('idms_access_token');

        const response = await axios.get(
          'http://localhost:3000/dashboard/login-history',
          {
            headers: {
              Authorization: `Bearer ${token}`,
            },
          }
        );

        // Backend returns { total, history }
        setLoginHistory(response.data.history || []);

      } catch (err) {
        console.error('Login history error:', err);
        setError(
          err.response?.data?.message ||
          'Unable to load login history.'
        );
      } finally {
        setLoading(false);
      }
    };

    fetchLoginHistory();
  }, []);

  const filteredHistory = loginHistory.filter((item) => {
    const search = searchTerm.toLowerCase();

    return (
      (item.userName || '').toLowerCase().includes(search) ||
      (item.email || '').toLowerCase().includes(search) ||
      (item.action || '').toLowerCase().includes(search)
    );
  });

  const successfulLogins = loginHistory.filter(
    item => item.action === 'LOGIN_SUCCESS'
  ).length;

  const failedLogins = loginHistory.filter(
    item => item.action === 'LOGIN_FAILED'
  ).length;

  const logoutCount = loginHistory.filter(
    item => item.action === 'LOGOUT'
  ).length;

  const getStatus = (action) => {
    if (action === 'LOGIN_SUCCESS') return 'Success';
    if (action === 'LOGIN_FAILED') return 'Failed';
    if (action === 'LOGOUT') return 'Logout';
    return action;
  };

  const getStatusStyle = (action) => {
    if (action === 'LOGIN_SUCCESS') {
      return 'bg-green-100 text-green-700';
    }

    if (action === 'LOGIN_FAILED') {
      return 'bg-red-100 text-red-700';
    }

    return 'bg-gray-100 text-gray-700';
  };

  const formatDate = (date) => {
    if (!date) return 'N/A';

    return new Date(date).toLocaleString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
  };

  return (
    <div className="space-y-6">

      {/* PAGE HEADER */}
      <div>
        <div className="flex items-center gap-3">
          <div className="rounded-xl bg-blue-100 p-3">
            <History className="h-6 w-6 text-blue-600" />
          </div>

          <div>
            <h1 className="text-2xl font-bold text-gray-800">
              Login History
            </h1>

            <p className="text-sm text-gray-500">
              Monitor user login and logout activities
            </p>
          </div>
        </div>
      </div>

      {/* STATISTICS */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">

        <div className="rounded-xl border bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-sm text-gray-500">Total Records</p>
            <History className="h-5 w-5 text-blue-500" />
          </div>

          <h2 className="mt-2 text-2xl font-bold text-gray-800">
            {loginHistory.length}
          </h2>
        </div>

        <div className="rounded-xl border bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-sm text-gray-500">Successful Logins</p>
            <CheckCircle className="h-5 w-5 text-green-500" />
          </div>

          <h2 className="mt-2 text-2xl font-bold text-green-600">
            {successfulLogins}
          </h2>
        </div>

        <div className="rounded-xl border bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-sm text-gray-500">Failed Logins</p>
            <XCircle className="h-5 w-5 text-red-500" />
          </div>

          <h2 className="mt-2 text-2xl font-bold text-red-600">
            {failedLogins}
          </h2>
        </div>

        <div className="rounded-xl border bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-sm text-gray-500">Logouts</p>
            <LogOut className="h-5 w-5 text-gray-500" />
          </div>

          <h2 className="mt-2 text-2xl font-bold text-gray-700">
            {logoutCount}
          </h2>
        </div>

      </div>

      {/* LOGIN HISTORY TABLE */}
      <div className="overflow-hidden rounded-xl border bg-white shadow-sm">

        <div className="flex flex-col justify-between gap-4 border-b p-5 md:flex-row md:items-center">

          <div>
            <h2 className="font-semibold text-gray-800">
              Authentication Records
            </h2>

            <p className="text-sm text-gray-500">
              View all recorded authentication activities
            </p>
          </div>

          <div className="relative">
            <Search className="absolute left-3 top-3 h-4 w-4 text-gray-400" />

            <input
              type="text"
              placeholder="Search records..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="rounded-lg border py-2 pl-9 pr-4 text-sm outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

        </div>

        {loading ? (
          <div className="p-10 text-center text-gray-500">
            Loading login history...
          </div>
        ) : error ? (
          <div className="p-10 text-center text-red-500">
            {error}
          </div>
        ) : filteredHistory.length === 0 ? (
          <div className="p-10 text-center text-gray-500">
            No login records found.
          </div>
        ) : (

          <div className="overflow-x-auto">

            <table className="w-full text-left text-sm">

              <thead className="bg-gray-50 text-gray-600">
                <tr>
                  <th className="px-5 py-4">User</th>
                  <th className="px-5 py-4">Email</th>
                  <th className="px-5 py-4">Activity</th>
                  <th className="px-5 py-4">Date & Time</th>
                  <th className="px-5 py-4">Status</th>
                </tr>
              </thead>

              <tbody className="divide-y">

                {filteredHistory.map((item) => (

                  <tr
                    key={item.auditId}
                    className="transition hover:bg-gray-50"
                  >

                    <td className="px-5 py-4 font-medium text-gray-800">
                      {item.userName || 'Unknown User'}
                    </td>

                    <td className="px-5 py-4 text-gray-600">
                      {item.email || 'N/A'}
                    </td>

                    <td className="px-5 py-4 text-gray-700">
                      {item.action}
                    </td>

                    <td className="px-5 py-4 text-gray-600">
                      <div className="flex items-center gap-2">
                        <Clock className="h-4 w-4 text-gray-400" />
                        {formatDate(item.loginTime)}
                      </div>
                    </td>

                    <td className="px-5 py-4">
                      <span
                        className={`rounded-full px-3 py-1 text-xs font-medium ${getStatusStyle(item.action)}`}
                      >
                        {getStatus(item.action)}
                      </span>
                    </td>

                  </tr>

                ))}

              </tbody>

            </table>

          </div>

        )}

        {!loading && !error && (
          <div className="border-t px-5 py-3 text-xs text-gray-500">
            Showing {filteredHistory.length} of {loginHistory.length} records
          </div>
        )}

      </div>

    </div>
  );
};

export default LoginHistory;
