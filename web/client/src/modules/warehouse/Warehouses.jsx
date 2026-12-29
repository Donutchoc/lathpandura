import { useEffect, useState } from 'react'
import { Boxes, Package, TriangleAlert, Search, Plus, Pencil, Trash2, Printer, MapPin, X, LogIn, Eye, User, Phone } from 'lucide-react'

const empty = { name: '', address: '', managerChoice: '', newName: '', newPhone: '', newEmail: '' }
const input = 'mt-1 w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 outline-none focus:border-indigo-500 focus:bg-white focus:ring-4 focus:ring-indigo-100'
const gradient = 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white'
const LOW_STOCK_LIMIT = 10
const LEVELS = {
  out: ['Out of stock', 'bg-red-100 text-red-700'],
  low: ['Low stock', 'bg-amber-100 text-amber-800'],
  ok: ['In stock', 'bg-emerald-100 text-emerald-700'],
}
const level = (quantity) => (quantity <= 0 ? 'out' : quantity < LOW_STOCK_LIMIT ? 'low' : 'ok')
const alertCount = (w) => w.outOfStock + w.lowStock

function Stat({ icon: Icon, label, value, color }) {
  return (
    <div className="flex items-center justify-between rounded-3xl border border-white bg-white/90 p-6 shadow-xl shadow-indigo-900/10 backdrop-blur">
      <div>
        <p className="text-sm font-medium text-slate-500">{label}</p>
        <p className="mt-1 text-4xl font-bold tracking-tight">{value}</p>
      </div>
      <span className={`rounded-2xl p-4 ${color}`}><Icon size={26} /></span>
    </div>
  )
}

function Modal({ title, onClose, children }) {
  return (
    <div className="fixed inset-0 z-20 grid place-items-center overflow-y-auto bg-slate-950/50 p-4 backdrop-blur-sm">
      <div role="dialog" aria-label={title} className="w-full max-w-md rounded-3xl bg-white p-7 shadow-2xl">
        <div className="mb-5 flex items-center justify-between">
          <h2 className="text-xl font-bold">{title}</h2>
          <button aria-label="Close" onClick={onClose} className="rounded-full p-2 hover:bg-slate-100"><X size={20} /></button>
        </div>
        {children}
      </div>
    </div>
  )
}

function DetailsPanel({ warehouse, onClose }) {
  const [rows, setRows] = useState(null)
  const [error, setError] = useState('')
  const [tab, setTab] = useState('all')

  useEffect(() => {
    fetch(`/api/warehouses/${warehouse.id}/stock`)
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error('Unable to load products'))))
      .then(setRows)
      .catch((e) => setError(e.message))
  }, [warehouse.id])

  const count = (key) => (rows ?? []).filter((r) => level(r.quantity) === key).length
  const shown = (rows ?? []).filter((r) => tab === 'all' || level(r.quantity) !== 'ok')

  return (
    <div className="fixed inset-0 z-20 flex justify-end bg-slate-950/50 backdrop-blur-sm print:hidden">
      <aside role="dialog" aria-label={`${warehouse.name} details`} className="flex h-full w-full max-w-xl flex-col overflow-y-auto bg-slate-50 shadow-2xl">
        <div className="bg-gradient-to-r from-blue-600 to-indigo-600 p-6 text-white">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-2xl font-bold">{warehouse.name}</h2>
              <p className="mt-1 flex items-center gap-1 text-sm text-blue-100"><MapPin size={14} /> {warehouse.address || 'No address'}</p>
              <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-blue-100">
                <span className="flex items-center gap-1"><User size={14} /> {warehouse.managerName || 'Manager not set'}</span>
                {warehouse.managerPhone && (
                  <a href={`tel:${warehouse.managerPhone}`} className="flex items-center gap-1 underline"><Phone size={14} /> {warehouse.managerPhone}</a>
                )}
                {warehouse.managerEmail && <span>{warehouse.managerEmail}</span>}
              </p>
            </div>
            <button aria-label="Close" onClick={onClose} className="rounded-full bg-white/15 p-2 hover:bg-white/25"><X size={20} /></button>
          </div>
          {rows && (
            <div className="mt-5 grid grid-cols-3 gap-3 text-center">
              {[['Current products', rows.length], ['Out of stock', count('out')], ['Low stock', count('low')]].map(([label, value]) => (
                <div key={label} className="rounded-2xl bg-white/15 p-3">
                  <p className="text-2xl font-bold">{value}</p>
                  <p className="text-xs text-blue-100">{label}</p>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="space-y-4 p-6">
          <div className="flex w-fit rounded-2xl bg-white p-1 shadow-sm">
            {[['all', 'All products'], ['alerts', 'Alerts only']].map(([key, label]) => (
              <button key={key} onClick={() => setTab(key)}
                className={`rounded-xl px-4 py-2 text-sm font-medium ${tab === key ? gradient : 'text-slate-500'}`}>
                {label}
              </button>
            ))}
          </div>

          {error && <p role="alert" className="rounded-2xl bg-red-50 p-4 text-sm text-red-700">{error}</p>}
          {!rows && !error && <p className="text-slate-500">Loading...</p>}
          {rows && !shown.length && (
            <p className="rounded-2xl bg-white p-8 text-center text-slate-500">
              {tab === 'alerts' ? 'No stock alerts in this warehouse' : 'No products in this warehouse yet'}
            </p>
          )}

          <ul className="space-y-2">
            {shown.map((r) => {
              const [label, tone] = LEVELS[level(r.quantity)]
              return (
                <li key={r.id} className="flex items-center justify-between gap-3 rounded-2xl bg-white p-4 shadow-sm">
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-slate-900">{r.product}</p>
                    <p className="text-sm text-slate-500">{r.brand}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-lg font-bold">{r.quantity} <span className="text-sm font-normal text-slate-500">{r.unit}</span></p>
                    <span className={`rounded-full px-3 py-0.5 text-xs font-semibold ${tone}`}>{label}</span>
                  </div>
                </li>
              )
            })}
          </ul>
        </div>
      </aside>
    </div>
  )
}

export default function Warehouses({ onOpen }) {
  const [rows, setRows] = useState([])
  const [managers, setManagers] = useState([])
  const [form, setForm] = useState(null)
  const [doomed, setDoomed] = useState(null)
  const [detail, setDetail] = useState(null)
  const [query, setQuery] = useState('')
  const [tab, setTab] = useState('All')
  const [error, setError] = useState('')
  const [formError, setFormError] = useState('')
  const [deleteError, setDeleteError] = useState('')
  const [saving, setSaving] = useState(false)

  const load = () =>
    fetch('/api/warehouses')
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error('Unable to load warehouses'))))
      .then(setRows)
      .catch((e) => setError(e.message))

  useEffect(() => { load() }, [])

  async function request(url, method, body) {
    const res = await fetch(url, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: body && JSON.stringify(body),
    })
    if (res.ok) return null
    const json = await res.json().catch(() => ({}))
    return Array.isArray(json.message) ? json.message.join(', ') : json.message || 'Something went wrong'
  }

  function openForm(w) {
    setFormError('')
    setForm(w ? {
      id: w.id, name: w.name, address: w.address ?? '',
      managerChoice: w.managerId ? String(w.managerId) : '', newName: '', newPhone: '', newEmail: '',
    } : empty)
    fetch('/api/warehouses/managers')
      .then((r) => (r.ok ? r.json() : []))
      .then(setManagers)
      .catch(() => setManagers([]))
  }

  async function save(e) {
    e.preventDefault()
    if (saving) return
    setSaving(true)
    setFormError('')
    try {
      const other = form.managerChoice === 'other'
      const body = {
        name: form.name,
        address: form.address,
        managerId: form.managerChoice && !other ? form.managerChoice : null,
        newManager: other ? { name: form.newName, phone: form.newPhone, email: form.newEmail } : null,
      }
      const failure = await request(form.id ? `/api/warehouses/${form.id}` : '/api/warehouses', form.id ? 'PUT' : 'POST', body)
      if (failure) {
        setFormError(failure)
        return
      }
      setForm(null)
      setError('')
      await load()
    } finally {
      setSaving(false)
    }
  }

  async function remove() {
    const failure = await request(`/api/warehouses/${doomed.id}`, 'DELETE')
    if (failure) return setDeleteError(failure)
    setDoomed(null)
    setError('')
    await load()
  }

  const products = rows.reduce((n, w) => n + w.items, 0)
  const alerts = rows.reduce((n, w) => n + alertCount(w), 0)
  const shown = rows.filter((w) =>
    `${w.name} ${w.address ?? ''} ${w.managerName ?? ''}`.toLowerCase().includes(query.toLowerCase()) &&
    (tab === 'All' || alertCount(w) > 0))

  return (
    <div className="min-h-screen bg-slate-100 pb-16 text-left text-slate-800">
      <header className={`${gradient} relative overflow-hidden px-6 pt-12 pb-28`}>
        <div className="absolute -top-24 -right-16 size-80 rounded-full bg-white/10" />
        <div className="absolute -bottom-32 left-1/3 size-72 rounded-full bg-sky-300/20" />
        <div className="relative mx-auto flex max-w-6xl flex-wrap items-end justify-between gap-6">
          <div>
            <p className="text-sm font-semibold tracking-widest text-blue-200 uppercase">Lakpandura Distribution</p>
            <h1 className="mt-2 text-4xl font-bold text-white">Warehouse Overview</h1>
            <p className="mt-2 text-blue-100">Monitor stock health and manage every location in one place.</p>
          </div>
          <div className="flex gap-3 print:hidden">
            <button onClick={() => window.print()} className="flex items-center gap-2 rounded-2xl bg-white/15 px-5 py-3 font-medium hover:bg-white/25">
              <Printer size={18} /> Report
            </button>
            <button onClick={() => openForm(null)} className="flex items-center gap-2 rounded-2xl bg-white px-5 py-3 font-semibold text-indigo-700 shadow-lg hover:scale-105">
              <Plus size={18} /> New warehouse
            </button>
          </div>
        </div>
      </header>

      <main className="relative mx-auto -mt-16 max-w-6xl px-6">
        <section className="grid gap-5 sm:grid-cols-3">
          <Stat icon={Boxes} label="Warehouses" value={rows.length} color="bg-indigo-100 text-indigo-600" />
          <Stat icon={Package} label="Current products" value={products} color="bg-sky-100 text-sky-600" />
          <Stat icon={TriangleAlert} label="Stock alerts" value={alerts} color="bg-amber-100 text-amber-600" />
        </section>

        <div className="my-8 flex flex-wrap items-center gap-4 print:hidden">
          <label className="flex min-w-64 flex-1 items-center gap-3 rounded-2xl bg-white px-5 shadow-sm">
            <Search size={18} className="text-slate-400" />
            <input aria-label="Search" placeholder="Search by warehouse, address or manager" className="w-full py-3 outline-none"
              value={query} onChange={(e) => setQuery(e.target.value)} />
          </label>
          <div className="flex rounded-2xl bg-white p-1 shadow-sm">
            {['All', 'With alerts'].map((t) => (
              <button key={t} onClick={() => setTab(t)}
                className={`rounded-xl px-5 py-2 text-sm font-medium ${tab === t ? gradient : 'text-slate-500'}`}>
                {t}
              </button>
            ))}
          </div>
        </div>

        {error && <p role="alert" className="mb-5 rounded-2xl bg-red-50 p-4 text-red-700">{error}</p>}

        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {shown.map((w) => (
            <article key={w.id} className="group rounded-3xl bg-white p-6 shadow-sm transition hover:-translate-y-2 hover:shadow-2xl hover:shadow-indigo-900/10">
              <div className="flex items-center justify-between gap-3">
                <span className={`${gradient} rounded-2xl p-3`}><Boxes size={24} /></span>
                {alertCount(w) > 0 ? (
                  <span className="flex items-center gap-1.5 rounded-full bg-amber-100 px-3 py-1.5 text-sm font-semibold text-amber-800">
                    <TriangleAlert size={15} /> {alertCount(w)} {alertCount(w) === 1 ? 'alert' : 'alerts'}
                  </span>
                ) : (
                  <span className="rounded-full bg-emerald-100 px-3 py-1.5 text-sm font-semibold text-emerald-700">No alerts</span>
                )}
              </div>
              <h2 className="mt-5 text-lg font-bold text-slate-900">{w.name}</h2>
              <p className="mt-1 flex items-center gap-1 text-sm text-slate-500"><MapPin size={14} /> {w.address || 'No address'}</p>
              <p className="mt-1 flex items-center gap-1 text-sm text-slate-500">
                <User size={14} /> {w.managerName ? `${w.managerName}${w.managerPhone ? ` · ${w.managerPhone}` : ''}` : 'Manager not set'}
              </p>
              <div className="mt-5 grid grid-cols-2 gap-3 text-sm">
                <div className={`rounded-2xl p-3 ${w.outOfStock ? 'bg-red-50 text-red-700' : 'bg-slate-50 text-slate-500'}`}>
                  <p className="text-xl font-bold">{w.outOfStock}</p><p>Out of stock</p>
                </div>
                <div className={`rounded-2xl p-3 ${w.lowStock ? 'bg-amber-50 text-amber-700' : 'bg-slate-50 text-slate-500'}`}>
                  <p className="text-xl font-bold">{w.lowStock}</p><p>Low stock</p>
                </div>
              </div>
              <div className="mt-5 flex gap-2 print:hidden">
                <button onClick={() => onOpen(w)} className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-indigo-600 py-2.5 text-sm font-medium text-white">
                  <LogIn size={16} /> Log in
                </button>
                <button onClick={() => setDetail(w)} className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-indigo-50 py-2.5 text-sm font-medium text-indigo-700 hover:bg-indigo-100">
                  <Eye size={16} /> Details
                </button>
                <button aria-label={`Edit ${w.name}`} onClick={() => openForm(w)} className="rounded-xl px-3 text-slate-400 hover:bg-indigo-50 hover:text-indigo-700">
                  <Pencil size={17} />
                </button>
                <button aria-label={`Delete ${w.name}`} onClick={() => { setDeleteError(''); setDoomed(w) }} className="rounded-xl px-3 text-slate-400 hover:bg-red-50 hover:text-red-600">
                  <Trash2 size={17} />
                </button>
              </div>
            </article>
          ))}
        </div>
        {!shown.length && <p className="py-16 text-center text-slate-500">No warehouses found</p>}
      </main>

      {detail && <DetailsPanel warehouse={detail} onClose={() => setDetail(null)} />}

      {form && (
        <Modal title={form.id ? 'Edit warehouse' : 'New warehouse'} onClose={() => setForm(null)}>
          <form onSubmit={save} className="space-y-4">
            <label className="block text-sm font-medium">Name
              <input required autoFocus className={input} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </label>
            <label className="block text-sm font-medium">Address
              <input className={input} value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
            </label>
            <p className="pt-1 text-xs font-semibold uppercase tracking-wide text-slate-500">Warehouse manager</p>
            <label className="block text-sm font-medium">Manager
              <select className={input} value={form.managerChoice} onChange={(e) => setForm({ ...form, managerChoice: e.target.value })}>
                <option value="">No manager yet</option>
                {managers.map((m) => (
                  <option key={m.id} value={m.id}>{m.name}{m.phone ? ` · ${m.phone}` : ''}</option>
                ))}
                <option value="other">Others (add a new manager)</option>
              </select>
            </label>
            {form.managerChoice === 'other' && (
              <div className="space-y-3 rounded-2xl bg-indigo-50 p-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-indigo-700">New manager details</p>
                <label className="block text-sm font-medium">Name
                  <input required className={input} value={form.newName} onChange={(e) => setForm({ ...form, newName: e.target.value })} />
                </label>
                <div className="grid grid-cols-2 gap-3">
                  <label className="block text-sm font-medium">Phone
                    <input type="tel" className={input} value={form.newPhone} onChange={(e) => setForm({ ...form, newPhone: e.target.value })} />
                  </label>
                  <label className="block text-sm font-medium">Email
                    <input type="email" className={input} value={form.newEmail} onChange={(e) => setForm({ ...form, newEmail: e.target.value })} />
                  </label>
                </div>
              </div>
            )}
            {formError && <p role="alert" className="text-sm text-red-600">{formError}</p>}
            <button disabled={saving} className={`${gradient} w-full rounded-2xl py-3 font-semibold disabled:opacity-60`}>
              {saving ? 'Saving...' : 'Save warehouse'}
            </button>
          </form>
        </Modal>
      )}

      {doomed && (
        <Modal title="Delete warehouse?" onClose={() => setDoomed(null)}>
          <p className="text-slate-600">
            {doomed.name} will be permanently removed. Its stock and open orders must be settled first.
          </p>
          {deleteError && (
            <p role="alert" className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-700">{deleteError}</p>
          )}
          <button onClick={remove} className="mt-5 w-full rounded-2xl bg-red-600 py-3 font-semibold text-white">
            Delete
          </button>
        </Modal>
      )}
    </div>
  )
}