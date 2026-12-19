import { useEffect, useState } from 'react';
import axios from 'axios';

import {
  Users,
  UserCheck,
  Shield,
  KeyRound,
  Activity,
  Clock,
  Settings,
  Database,
  ArrowUpRight,
  Monitor,
  RefreshCw,
  Inbox,
  TrendingUp,
} from 'lucide-react';

const API_URL = 'http://localhost:3000';

/* ------------------------------------------------------------------ */
/*  Small reusable UI pieces                                           */
/* ------------------------------------------------------------------ */

const Skeleton = ({ className = '' }) => (
  <div
    className={`animate-pulse rounded-md bg-gray-200 ${className}`}
    aria-hidden="true"
  />
);

const ErrorBox = ({ message, onRetry }) => (
  <div className="flex items-center justify-between gap-3 rounded-xl border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-600">
    <span>{message}</span>
    {onRetry && (
      <button
        type="button"
        onClick={onRetry}
        className="inline-flex items-center gap-1.5 rounded-lg bg-red-100 px-3 py-1.5 font-medium text-red-700 transition hover:bg-red-200"
      >
        <RefreshCw size={14} />
        Retry
      </button>
    )}
  </div>
);

const EmptyState = ({ icon: Icon, title, description }) => (
  <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-gray-200 bg-gray-50/50 px-6 py-10 text-center">
    <div className="rounded-full bg-white p-3 text-gray-400 shadow-sm">
      <Icon size={22} />
    </div>
    <p className="mt-3 text-sm font-semibold text-gray-700">{title}</p>
    {description && (
      <p className="mt-1 text-xs text-gray-500">{description}</p>
    )}
  </div>
);

const SectionTitle = ({ icon: Icon, title, description, accent = 'blue' }) => {
  const accents = {
    blue: 'bg-blue-50 text-blue-600',
    green: 'bg-green-50 text-green-600',
    purple: 'bg-purple-50 text-purple-600',
    orange: 'bg-orange-50 text-orange-600',
    gray: 'bg-gray-100 text-gray-500',
  };

  return (
    <div className="mb-5 flex items-start justify-between gap-3">
      <div className="flex items-start gap-3">
        {Icon && (
          <div className={`rounded-xl p-2.5 ${accents[accent]}`}>
            <Icon size={20} />
          </div>
        )}
        <div>
          <h2 className="text-lg font-semibold text-gray-800">{title}</h2>
          {description && (
            <p className="mt-0.5 text-sm text-gray-500">{description}</p>
          )}
        </div>
      </div>
    </div>
  );
};

/* ------------------------------------------------------------------ */
/*  Main component                                                     */
/* ------------------------------------------------------------------ */

const AdminDashboard = () => {
  const [statistics, setStatistics] = useState({
    totalUsers: 0,
    activeUsers: 0,
    totalRoles: 0,
    totalPermissions: 0,
  });

  const [activities, setActivities] = useState([]);
  const [activeSessions, setActiveSessions] = useState([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [activitiesLoading, setActivitiesLoading] = useState(true);
  const [activitiesError, setActivitiesError] = useState('');

  const [sessionsLoading, setSessionsLoading] = useState(true);
  const [sessionsError, setSessionsError] = useState('');

  const getAuthHeaders = () => {
    const token = sessionStorage.getItem('idms_access_token');
    return { Authorization: `Bearer ${token}` };
  };

  const fetchStatistics = async () => {
    try {
      setLoading(true);
      setError('');
      const response = await axios.get(`${API_URL}/dashboard/statistics`, {
        headers: getAuthHeaders(),
      });
      setStatistics(response.data);
    } catch (err) {
      console.error('Dashboard statistics error:', err);
      setError(
        err.response?.data?.message ||
          'Failed to load dashboard statistics.'
      );
    } finally {
      setLoading(false);
    }
  };

  const fetchRecentActivities = async () => {
    try {
      setActivitiesLoading(true);
      setActivitiesError('');
      const response = await axios.get(
        `${API_URL}/dashboard/recent-activities`,
        { headers: getAuthHeaders() }
      );
      setActivities(response.data.activities || []);
    } catch (err) {
      console.error('Recent activities error:', err);
      setActivitiesError(
        err.response?.data?.message ||
          'Failed to load recent activities.'
      );
    } finally {
      setActivitiesLoading(false);
    }
  };

  const fetchActiveSessions = async () => {
    try {
      setSessionsLoading(true);
      setSessionsError('');
      const response = await axios.get(
        `${API_URL}/dashboard/active-sessions`,
        { headers: getAuthHeaders() }
      );
      setActiveSessions(response.data.sessions || []);
    } catch (err) {
      console.error('Active sessions error:', err);
      setSessionsError(
        err.response?.data?.message ||
          'Failed to load active sessions.'
      );
    } finally {
      setSessionsLoading(false);
    }
  };

  useEffect(() => {
    fetchStatistics();
    fetchRecentActivities();
    fetchActiveSessions();
  }, []);

  const formatDate = (date) => {
    if (!date) return 'Unknown';
    return new Date(date).toLocaleString(undefined, {
      dateStyle: 'medium',
      timeStyle: 'short',
    });
  };

  const statCards = [
    {
      title: 'Total Users',
      value: statistics.totalUsers,
      icon: Users,
      gradient: 'from-blue-500 to-blue-600',
      ring: 'ring-blue-500/10',
      trend: 'All registered users',
    },
    {
      title: 'Active Users',
      value: statistics.activeUsers,
      icon: UserCheck,
      gradient: 'from-emerald-500 to-green-600',
      ring: 'ring-emerald-500/10',
      trend: 'Currently enabled',
    },
    {
      title: 'Total Roles',
      value: statistics.totalRoles,
      icon: Shield,
      gradient: 'from-purple-500 to-violet-600',
      ring: 'ring-purple-500/10',
      trend: 'Access levels configured',
    },
    {
      title: 'Total Permissions',
      value: statistics.totalPermissions,
      icon: KeyRound,
      gradient: 'from-orange-500 to-amber-600',
      ring: 'ring-orange-500/10',
      trend: 'Granular controls',
    },
  ];

  const quickOverview = [
    {
      icon: Users,
      title: 'User Management',
      description: 'Manage system users',
      color: 'bg-blue-50 text-blue-600',
    },
    {
      icon: Shield,
      title: 'Role Management',
      description: 'Manage roles and access',
      color: 'bg-purple-50 text-purple-600',
    },
    {
      icon: Settings,
      title: 'System Settings',
      description: 'Manage system configuration',
      color: 'bg-emerald-50 text-emerald-600',
    },
    {
      icon: Database,
      title: 'Database',
      description: 'Backup and recovery',
      color: 'bg-orange-50 text-orange-600',
    },
  ];

  return (
    <div className="space-y-8">
      {/* ---------------- HEADER ---------------- */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-gray-900">
            Dashboard Overview
          </h1>
          <p className="mt-1.5 text-sm text-gray-500">
            Welcome to the IDMS Admin Dashboard. Monitor your system statistics
            and activities from here.
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 self-start rounded-full bg-green-50 px-3 py-1 text-xs font-medium text-green-700 ring-1 ring-inset ring-green-600/20 sm:self-auto">
          <span className="relative flex h-2 w-2">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-green-400 opacity-75" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-green-500" />
          </span>
          Live
        </span>
      </div>

      {/* ---------------- STATISTICS ---------------- */}
      <section>
        <SectionTitle
          icon={Activity}
          title="System Statistics"
          description="A quick snapshot of your system."
          accent="blue"
        />

        {loading && (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <div
                key={i}
                className="rounded-2xl border border-gray-200 bg-white p-5"
              >
                <Skeleton className="h-4 w-24" />
                <div className="mt-4 flex items-center justify-between">
                  <Skeleton className="h-9 w-16" />
                  <Skeleton className="h-12 w-12 rounded-xl" />
                </div>
              </div>
            ))}
          </div>
        )}

        {error && (
          <ErrorBox message={error} onRetry={fetchStatistics} />
        )}

        {!loading && !error && (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
            {statCards.map((card) => {
              const Icon = card.icon;
              return (
                <div
                  key={card.title}
                  className={`group relative overflow-hidden rounded-2xl border border-gray-200 bg-white p-5 shadow-sm transition-all duration-300 hover:-translate-y-0.5 hover:shadow-lg ${card.ring} hover:ring-4`}
                >
                  {/* soft gradient blob */}
                  <div
                    className={`pointer-events-none absolute -right-8 -top-8 h-24 w-24 rounded-full bg-gradient-to-br ${card.gradient} opacity-10 blur-2xl transition-opacity duration-300 group-hover:opacity-20`}
                  />

                  <div className="relative flex items-start justify-between">
                    <div>
                      <p className="text-sm font-medium text-gray-500">
                        {card.title}
                      </p>
                      <h2 className="mt-2 text-3xl font-bold tracking-tight text-gray-900">
                        {card.value}
                      </h2>
                    </div>

                    <div
                      className={`rounded-xl bg-gradient-to-br ${card.gradient} p-3 text-white shadow-md`}
                    >
                      <Icon size={22} />
                    </div>
                  </div>

                  <p className="relative mt-3 flex items-center gap-1 text-xs text-gray-400">
                    <TrendingUp size={13} />
                    {card.trend}
                  </p>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* ---------------- ACTIVITIES + QUICK OVERVIEW ---------------- */}
      <section className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        {/* Recent activities */}
        <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm xl:col-span-2">
          <SectionTitle
            icon={Activity}
            title="Recent Activities"
            description="Latest activities across the system."
            accent="blue"
          />

          {activitiesLoading && (
            <div className="space-y-5">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="flex items-start gap-4">
                  <Skeleton className="h-11 w-11 rounded-xl" />
                  <div className="flex-1 space-y-2">
                    <Skeleton className="h-4 w-1/3" />
                    <Skeleton className="h-3 w-1/2" />
                    <Skeleton className="h-3 w-24" />
                  </div>
                </div>
              ))}
            </div>
          )}

          {activitiesError && (
            <ErrorBox message={activitiesError} onRetry={fetchRecentActivities} />
          )}

          {!activitiesLoading &&
            !activitiesError &&
            activities.length === 0 && (
              <EmptyState
                icon={Inbox}
                title="No recent activities"
                description="System activity will appear here once users start interacting."
              />
            )}

          {!activitiesLoading &&
            !activitiesError &&
            activities.length > 0 && (
              <ul className="relative space-y-5">
                {/* timeline line */}
                <span className="absolute left-[22px] top-2 bottom-2 w-px bg-gray-100" />

                {activities.map((item) => (
                  <li key={item.auditId} className="relative flex items-start gap-4">
                    <div className="z-10 rounded-xl bg-blue-50 p-2.5 text-blue-600 ring-4 ring-white">
                      <Activity size={18} />
                    </div>

                    <div className="min-w-0 flex-1 rounded-xl bg-gray-50/70 px-4 py-3 transition-colors hover:bg-gray-50">
                      <div className="flex items-start justify-between gap-3">
                        <h3 className="text-sm font-semibold text-gray-800">
                          {item.action}
                        </h3>
                        <span className="whitespace-nowrap text-xs text-gray-400">
                          {formatDate(item.createdAt)}
                        </span>
                      </div>

                      <p className="mt-1 text-sm text-gray-500">
                        {item.actorName}
                        {item.entityLabel ? ` — ${item.entityLabel}` : ''}
                      </p>

                      <span className="mt-2 inline-flex items-center rounded-full bg-blue-50 px-2 py-0.5 text-[11px] font-medium text-blue-600">
                        {item.entityType || 'System'}
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            )}
        </div>

        {/* Quick overview */}
        <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
          <SectionTitle
            icon={Settings}
            title="Quick Overview"
            description="Admin system information."
            accent="gray"
          />

          <div className="space-y-3">
            {quickOverview.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.title}
                  type="button"
                  className="flex w-full items-center gap-3 rounded-xl p-2.5 text-left transition hover:bg-gray-50"
                >
                  <div className={`rounded-lg p-2.5 ${item.color}`}>
                    <Icon size={18} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-gray-800">
                      {item.title}
                    </p>
                    <p className="truncate text-xs text-gray-500">
                      {item.description}
                    </p>
                  </div>
                  <ArrowUpRight
                    size={16}
                    className="text-gray-300 transition group-hover:text-gray-500"
                  />
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* ---------------- ACTIVE SESSIONS ---------------- */}
      <section className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
        <SectionTitle
          icon={Monitor}
          title="Currently Logged-in Users"
          description="Users with active login sessions."
          accent="green"
        />

        {sessionsLoading && (
          <div className="space-y-3">
            {Array.from({ length: 3 }).map((_, i) => (
              <Skeleton key={i} className="h-12 w-full" />
            ))}
          </div>
        )}

        {sessionsError && (
          <ErrorBox message={sessionsError} onRetry={fetchActiveSessions} />
        )}

        {!sessionsLoading && !sessionsError && activeSessions.length === 0 && (
          <EmptyState
            icon={Monitor}
            title="No active sessions"
            description="There are currently no users logged in."
          />
        )}

        {!sessionsLoading &&
          !sessionsError &&
          activeSessions.length > 0 && (
            <>
              <div className="mb-4 inline-flex items-center gap-2 rounded-full bg-green-50 px-3 py-1 text-sm font-semibold text-green-700">
                <span className="relative flex h-2 w-2">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-green-400 opacity-75" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-green-500" />
                </span>
                {activeSessions.length} Active Session(s)
              </div>

              <div className="overflow-x-auto rounded-xl border border-gray-100">
                <table className="w-full text-left text-sm">
                  <thead className="bg-gray-50/80">
                    <tr className="text-gray-500">
                      <th className="px-4 py-3 font-medium">User</th>
                      <th className="px-4 py-3 font-medium">Email</th>
                      <th className="px-4 py-3 font-medium">Role</th>
                      <th className="px-4 py-3 font-medium">Login Time</th>
                      <th className="px-4 py-3 font-medium">Session</th>
                    </tr>
                  </thead>

                  <tbody>
                    {activeSessions.map((session) => (
                      <tr
                        key={session.sessionId}
                        className="border-t border-gray-100 transition-colors hover:bg-gray-50/60"
                      >
                        <td className="px-4 py-3.5">
                          <div className="flex items-center gap-3">
                            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-br from-blue-500 to-indigo-500 text-xs font-semibold text-white">
                              {(session.fullName || '?')
                                .split(' ')
                                .map((n) => n[0])
                                .join('')
                                .slice(0, 2)
                                .toUpperCase()}
                            </div>
                            <span className="font-medium text-gray-800">
                              {session.fullName}
                            </span>
                          </div>
                        </td>

                        <td className="px-4 py-3.5 text-gray-500">
                          {session.email}
                        </td>

                        <td className="px-4 py-3.5">
                          <div className="flex flex-wrap gap-1">
                            {(session.roles || []).map((role) => (
                              <span
                                key={role}
                                className="rounded-full bg-blue-50 px-2 py-0.5 text-xs text-blue-700"
                              >
                                {role}
                              </span>
                            ))}
                          </div>
                        </td>

                        <td className="px-4 py-3.5 text-gray-500">
                          {formatDate(session.loginAt)}
                        </td>

                        <td className="px-4 py-3.5">
                          <span className="inline-flex items-center gap-1.5 rounded-full bg-green-100 px-2.5 py-1 text-xs font-medium text-green-700">
                            <span className="h-1.5 w-1.5 rounded-full bg-green-500" />
                            Active
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
      </section>

      {/* ---------------- USER ACTIVITY OVERVIEW ---------------- */}
      <section className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
        <SectionTitle
          icon={UserCheck}
          title="User Activity Overview"
          description="Overview of user activity information."
          accent="purple"
        />

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          {[
            {
              icon: UserCheck,
              label: 'Active Accounts',
              value: statistics.activeUsers,
              color: 'bg-blue-50 text-blue-600',
            },
            {
              icon: Monitor,
              label: 'Online Sessions',
              value: activeSessions.length,
              color: 'bg-green-50 text-green-600',
            },
            {
              icon: Clock,
              label: 'Recent Activities',
              value: `${activities.length}`,
              suffix: 'Activities',
              color: 'bg-orange-50 text-orange-600',
            },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.label}
                className="rounded-xl border border-gray-100 bg-gray-50/50 p-4 transition hover:border-gray-200 hover:bg-gray-50"
              >
                <div className="flex items-center gap-2">
                  <div className={`rounded-lg p-2 ${item.color}`}>
                    <Icon size={16} />
                  </div>
                  <span className="text-sm text-gray-500">{item.label}</span>
                </div>

                <p className="mt-3 text-2xl font-bold text-gray-900">
                  {item.value}
                  {item.suffix && (
                    <span className="ml-1.5 text-sm font-medium text-gray-400">
                      {item.suffix}
                    </span>
                  )}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* ---------------- SYSTEM OVERVIEW ---------------- */}
      <section className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
        <SectionTitle
          icon={Database}
          title="System Overview"
          description="Current system configuration summary."
          accent="orange"
        />

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="group rounded-xl border border-gray-100 bg-gradient-to-br from-white to-gray-50 p-5 transition hover:border-purple-200 hover:shadow-sm">
            <div className="flex items-center gap-2 text-purple-600">
              <Shield size={16} />
              <p className="text-sm font-medium text-gray-500">
                Configured Roles
              </p>
            </div>
            <p className="mt-3 text-3xl font-bold text-gray-900">
              {statistics.totalRoles}
            </p>
          </div>

          <div className="group rounded-xl border border-gray-100 bg-gradient-to-br from-white to-gray-50 p-5 transition hover:border-orange-200 hover:shadow-sm">
            <div className="flex items-center gap-2 text-orange-600">
              <KeyRound size={16} />
              <p className="text-sm font-medium text-gray-500">
                Configured Permissions
              </p>
            </div>
            <p className="mt-3 text-3xl font-bold text-gray-900">
              {statistics.totalPermissions}
            </p>
          </div>
        </div>
      </section>
    </div>
  );
};

export default AdminDashboard;