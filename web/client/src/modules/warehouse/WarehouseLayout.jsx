import { useEffect, useState } from "react";
import {
  LayoutDashboard, Boxes, MapPin, Layers,
  ArrowDownToLine, ArrowUpFromLine, ClipboardCheck,
  Repeat, History, Truck, BookOpen, BarChart3,
  Bell, Tags, LogOut, ArrowLeft, Search,
  ChevronsLeft, ChevronsRight, CalendarDays, Inbox,
  Warehouse
} from "lucide-react";
import BatchesPage from "./BatchesPage";
import DashboardPage from "./DashboardPage";
import InventoryPage from "./InventoryPage";
import LocationsPage from "./LocationsPage";
import StockRequestsPage from "./StockRequestsPage";
import InboundPage from "./InboundPage";
import OutboundPage from "./OutboundPage";
import SupplierOrders from "./SupplierOrders";

const groups = [
  { title: "OVERVIEW", items: [{ id: "dashboard", label: "Dashboard", icon: LayoutDashboard }] },
  {
    title: "STOCK",
    items: [
      { id: "inventory", label: "Inventory", icon: Boxes },
      { id: "locations", label: "Locations", icon: MapPin },
      { id: "batches", label: "Batches & Expiry", icon: Layers },
      { id: "master", label: "Brands & Warehouse", icon: Tags }
    ]
  },
  {
    title: "OPERATIONS",
    items: [
      { id: "requests", label: "Stock Requests", icon: Inbox },
      { id: "inbound", label: "Inbound", icon: ArrowDownToLine },
      { id: "outbound", label: "Outbound", icon: ArrowUpFromLine },
      { id: "adjustments", label: "Adjustments & Counts", icon: ClipboardCheck },
      { id: "transfers", label: "Transfers", icon: Repeat },
      { id: "movements", label: "Movements", icon: History }
    ]
  },
  {
    title: "SUPPLIERS",
    items: [
      { id: "suppliers", label: "Suppliers", icon: Truck },
      { id: "ledger", label: "Supplier Ledger", icon: BookOpen }
    ]
  },
  {
    title: "INSIGHTS",
    items: [
      { id: "reports", label: "Reports", icon: BarChart3 },
      { id: "notifications", label: "Notifications", icon: Bell }
    ]
  }
];

const allItems = groups.flatMap(g => g.items);
const BUILT = ["dashboard", "inventory", "locations", "requests", "inbound", "outbound", "suppliers","batches"];

export default function WarehouseLayout({ warehouse, token, onExit }) {
  const [collapsed, setCollapsed] = useState(false);
  const [lang, setLang] = useState("en");
  const [activeTab, setActiveTab] = useState("dashboard");
  const [pending, setPending] = useState(0);

  const base = `/api/warehouses/${warehouse.id}`;
  const initials = (warehouse.managerName || "WM").split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join("");
  const code = `WH-${String(warehouse.id).padStart(2, "0")}`;
  const currentPage = allItems.find(i => i.id === activeTab)?.label ?? "Dashboard";

  const refreshPending = () =>
    fetch(`${base}/requests/summary`, { headers: { Authorization: `Bearer ${token}` } })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => d && setPending(d.pending))
      .catch(() => {});

  useEffect(() => {
    refreshPending();
    const timer = setInterval(refreshPending, 30000);
    return () => clearInterval(timer);
  }, []);

  const today = new Date().toLocaleDateString("en-GB", {
    weekday: "short",
    day: "2-digit",
    month: "short",
    year: "numeric"
  });

  return (
    <div className="flex h-screen gap-3 bg-gradient-to-br from-slate-200 via-slate-100 to-blue-100 p-3 text-left text-slate-800">
      {/* SIDEBAR */}
      <aside
        className={`relative flex shrink-0 flex-col overflow-hidden rounded-3xl bg-[#0b1226] text-slate-300 shadow-2xl transition-all duration-300 ${
          collapsed ? "w-[76px]" : "w-64"
        }`}
      >
        <div className="pointer-events-none absolute -left-16 -top-16 h-56 w-56 rounded-full bg-blue-600/30 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-20 -right-16 h-56 w-56 rounded-full bg-indigo-500/20 blur-3xl" />

        <div className={`relative flex items-center gap-3 px-4 pb-5 pt-5 ${collapsed ? "justify-center" : ""}`}>
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-white text-slate-900 shadow-lg ring-2 ring-white/20">
            <Warehouse size={22} />
          </div>
          {!collapsed && (
            <div className="leading-tight">
              <h2 className="text-[15px] font-bold tracking-wide text-white">Lathpandura</h2>
              <p className="text-[10px] uppercase tracking-wider text-blue-300/80">Distribution · Inventory</p>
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
                {group.items.map(({ id, label, icon: Icon }) => {
                  const isActive = activeTab === id;
                  return (
                    <button
                      key={id}
                      onClick={() => setActiveTab(id)}
                      title={collapsed ? label : undefined}
                      className={`group flex w-full items-center gap-3 rounded-2xl px-2.5 py-2 text-sm transition-all ${
                        collapsed ? "justify-center" : ""
                      } ${
                        isActive
                          ? "bg-gradient-to-r from-blue-600 to-indigo-500 font-medium text-white shadow-lg shadow-blue-600/30"
                          : "text-slate-400 hover:bg-white/5 hover:text-white"
                      }`}
                    >
                      <span
                        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${
                          isActive ? "bg-white/20" : "bg-white/5 group-hover:bg-white/10"
                        }`}
                      >
                        <Icon size={17} />
                      </span>
                      {!collapsed && <span className="truncate">{label}</span>}
                      {!collapsed && id === "requests" && pending > 0 && (
                        <span className="ml-auto rounded-full bg-rose-500 px-2 py-0.5 text-[10px] font-bold text-white">
                          {pending}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        <div className="relative space-y-2 border-t border-white/10 p-3">
          <div className={`flex items-center gap-3 rounded-2xl bg-white/5 p-2 ${collapsed ? "justify-center" : ""}`}>
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-amber-400 to-orange-500 text-sm font-bold text-white">
              {initials}
            </div>
            {!collapsed && (
              <div className="min-w-0 leading-tight">
                <p className="truncate text-sm font-medium text-white">{warehouse.managerName || "Manager not set"}</p>
                <p className="truncate text-[11px] text-slate-400">{warehouse.name}</p>
              </div>
            )}
          </div>
          <button
            onClick={() => setCollapsed(c => !c)}
            className="flex w-full items-center justify-center gap-2 rounded-xl py-2 text-xs text-slate-500 hover:bg-white/5 hover:text-white"
          >
            {collapsed ? <ChevronsRight size={16} /> : (<><ChevronsLeft size={16} /> Collapse</>)}
          </button>
        </div>
      </aside>

      {/* MAIN CONTENT */}
      <div className="flex min-w-0 flex-1 flex-col gap-3">
        <header className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-white/60 bg-white/70 px-5 py-3 shadow-lg shadow-slate-300/40 backdrop-blur-xl">
          <div className="flex min-w-0 items-center gap-4">
            <button
              onClick={() => setActiveTab("dashboard")}
              aria-label="Back to dashboard"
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
              <h1 className="truncate text-xl font-bold text-slate-900">{currentPage}</h1>
            </div>
          </div>

          <div className="hidden max-w-sm flex-1 items-center gap-2 rounded-2xl bg-slate-100/80 px-3 py-2 ring-1 ring-slate-200 focus-within:bg-white focus-within:ring-blue-400 lg:flex">
            <Search size={15} className="text-slate-400" />
            <input
              placeholder="Search product, batch, GRN..."
              className="w-full bg-transparent text-sm outline-none placeholder:text-slate-400"
            />
          </div>

          <div className="flex shrink-0 items-center gap-2.5">
            <div className="hidden items-center gap-2 rounded-2xl bg-emerald-50 px-3 py-2 ring-1 ring-emerald-200 xl:flex">
              <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-500" />
              <span className="text-xs font-semibold text-emerald-700">{code}</span>
              <span className="text-xs text-emerald-600">Live</span>
            </div>

            <div className="hidden items-center gap-1.5 rounded-xl bg-slate-100/80 px-3 py-2 text-xs text-slate-600 ring-1 ring-slate-200 2xl:flex">
              <CalendarDays size={14} />
              {today}
            </div>

            <div className="flex rounded-xl bg-slate-100 p-0.5 text-xs font-medium ring-1 ring-slate-200">
              {["si", "en"].map(l => (
                <button
                  key={l}
                  onClick={() => setLang(l)}
                  className={`rounded-[10px] px-2.5 py-1 transition ${
                    lang === l ? "bg-white text-slate-900 shadow-sm" : "text-slate-500"
                  }`}
                >
                  {l === "si" ? "සිං" : "EN"}
                </button>
              ))}
            </div>

            <button
              onClick={() => setActiveTab("requests")}
              aria-label="Pending stock requests"
              className="relative flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-slate-600 ring-1 ring-slate-200 hover:bg-white"
            >
              <Bell size={16} />
              {pending > 0 && (
                <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white ring-2 ring-white">
                  {pending}
                </span>
              )}
            </button>

            <button
              onClick={onExit}
              className="flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-slate-900 to-slate-700 px-3.5 py-2 text-xs font-semibold text-white shadow-md hover:from-rose-600 hover:to-rose-500"
            >
              <LogOut size={14} />
              Lock & exit
            </button>
          </div>
        </header>

        <main className="min-h-0 flex-1 overflow-y-auto rounded-3xl p-1">
          {activeTab === "dashboard" && <DashboardPage url={base} token={token} />}
          {activeTab === "inventory" && <InventoryPage url={base} token={token} />}
          {activeTab === "locations" && <LocationsPage url={base} token={token} />}
          {activeTab === "requests" && (
            <StockRequestsPage url={base} token={token} onChanged={refreshPending} />
          )}
          {activeTab === "inbound" && <InboundPage url={base} token={token} />}
          {activeTab === "outbound" && <OutboundPage url={base} token={token} onChanged={refreshPending} />}
          {activeTab === "suppliers" && <SupplierOrders url={base} token={token} />}
          {activeTab === "batches" && <BatchesPage url={base} token={token} />}
          {!BUILT.includes(activeTab) && (
            <div className="grid h-full place-items-center rounded-3xl bg-white/70 text-slate-500">
              {currentPage} is coming soon
            </div>
          )}
        </main>
      </div>
    </div>
  );
}