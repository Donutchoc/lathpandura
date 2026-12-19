
import { useState } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import {
  MapPin, Users, History,
  LogOut, ArrowLeft,
  ChevronsLeft, ChevronsRight, CalendarDays,
  Route as RouteIcon
} from "lucide-react";

const groups = [
  {
    title: "ROUTE MANAGEMENT",
    items: [
      { to: "/finance/routes", label: "Routes & Areas", icon: MapPin },
      { to: "/finance/sales-reps", label: "Sales Reps", icon: Users },
      { to: "/finance/assignments", label: "Assignment History", icon: History }
    ]
  }
];

const allItems = groups.flatMap(g => g.items);

export default function FinanceLayout() {
  const [collapsed, setCollapsed] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();

  const currentPage =
    allItems.find(i => location.pathname.startsWith(i.to))?.label ?? "Routes & Areas";

  const today = new Date().toLocaleDateString("en-GB", {
    weekday: "short",
    day: "2-digit",
    month: "short",
    year: "numeric"
  });

  return (
    <div className="flex h-screen gap-3 bg-gradient-to-br from-slate-200 via-slate-100 to-blue-100 p-3 text-slate-800">
      <aside
        className={`relative flex shrink-0 flex-col overflow-hidden rounded-3xl bg-[#0b1226] text-slate-300 shadow-2xl transition-all duration-300 ${
          collapsed ? "w-[76px]" : "w-64"
        }`}
      >
        <div className="pointer-events-none absolute -left-16 -top-16 h-56 w-56 rounded-full bg-blue-600/30 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-20 -right-16 h-56 w-56 rounded-full bg-indigo-500/20 blur-3xl" />

        <div
          className={`relative flex items-center gap-3 px-4 pb-5 pt-5 ${
            collapsed ? "justify-center" : ""
          }`}
        >
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-white text-slate-900 shadow-lg ring-2 ring-white/20">
            <RouteIcon size={22} />
          </div>

          {!collapsed && (
            <div className="leading-tight">
              <h2 className="text-[15px] font-bold tracking-wide text-white">
                Lathpandura
              </h2>
              <p className="text-[10px] uppercase tracking-wider text-blue-300/80">
                Distribution · Routes
              </p>
            </div>
          )}
        </div>

        <nav className="relative flex-1 space-y-4 overflow-y-auto px-3 pb-3 pt-1 [scrollbar-width:none]">
          {groups.map(group => (
            <div key={group.title}>
              {!collapsed ? (
                <p className="mb-2 px-3 text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-500">
                  {group.title}
                </p>
              ) : (
                <div className="mx-auto mb-2 h-px w-6 bg-white/10" />
              )}

              <div className="space-y-1">
                {group.items.map(({ to, label, icon: Icon }) => (
                  <NavLink
                    key={to}
                    to={to}
                    title={collapsed ? label : undefined}
                    className={({ isActive }) =>
                      `group flex w-full items-center gap-3 rounded-2xl px-2.5 py-2 text-sm transition-all ${
                        collapsed ? "justify-center" : ""
                      } ${
                        isActive
                          ? "bg-gradient-to-r from-blue-600 to-indigo-500 font-medium text-white shadow-lg shadow-blue-600/30"
                          : "text-slate-400 hover:bg-white/5 hover:text-white"
                      }`
                    }
                  >
                    {({ isActive }) => (
                      <>
                        <span
                          className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${
                            isActive
                              ? "bg-white/20"
                              : "bg-white/5 group-hover:bg-white/10"
                          }`}
                        >
                          <Icon size={17} />
                        </span>
                        {!collapsed && <span className="truncate">{label}</span>}
                      </>
                    )}
                  </NavLink>
                ))}
              </div>
            </div>
          ))}
        </nav>

        <div className="relative space-y-2 border-t border-white/10 p-3">
          <div
            className={`flex items-center gap-3 rounded-2xl bg-white/5 p-2 ${
              collapsed ? "justify-center" : ""
            }`}
          >
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-amber-400 to-orange-500 text-sm font-bold text-white">
              RM
            </div>

            {!collapsed && (
              <div className="min-w-0 leading-tight">
                <p className="truncate text-sm font-medium text-white">
                  Route Manager
                </p>
                <p className="text-[11px] text-slate-400">
                  Sales Rep &amp; Route Manager
                </p>
              </div>
            )}
          </div>

          <button
            onClick={() => setCollapsed(c => !c)}
            className="flex w-full items-center justify-center gap-2 rounded-xl py-2 text-xs text-slate-500 hover:bg-white/5 hover:text-white"
          >
            {collapsed ? (
              <ChevronsRight size={16} />
            ) : (
              <>
                <ChevronsLeft size={16} /> Collapse
              </>
            )}
          </button>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col gap-3">
        <header className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-white/60 bg-white/70 px-5 py-3 shadow-lg shadow-slate-300/40 backdrop-blur-xl">
          <div className="flex min-w-0 items-center gap-4">
            <button
              onClick={() => navigate(-1)}
              className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-slate-700 hover:bg-slate-200"
            >
              <ArrowLeft size={16} />
            </button>

            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
                <span>Lathpandura Distribution</span>
                <span>/</span>
                <span className="font-medium text-blue-600">{currentPage}</span>
              </div>

              <h1 className="truncate text-xl font-bold text-slate-900">
                {currentPage}
              </h1>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2.5">
            <div className="hidden items-center gap-1.5 rounded-xl bg-slate-100/80 px-3 py-2 text-xs text-slate-600 ring-1 ring-slate-200 sm:flex">
              <CalendarDays size={14} />
              {today}
            </div>

            <button
              onClick={() => console.log("Lock & exit")}
              className="flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-slate-900 to-slate-700 px-3.5 py-2 text-xs font-semibold text-white shadow-md hover:from-rose-600 hover:to-rose-500"
            >
              <LogOut size={14} />
              Lock &amp; exit
            </button>
          </div>
        </header>

        <main className="min-h-0 flex-1 overflow-y-auto rounded-3xl p-1">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
