import { useEffect, useState } from 'react'
import { Boxes, Package, TriangleAlert, Search, Plus, Pencil, Trash2, Printer, MapPin, LogIn, X } from 'lucide-react'

const empty = { name: '', address: '' }
const input = 'mt-1 w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 outline-none focus:border-indigo-500 focus:bg-white focus:ring-4 focus:ring-indigo-100'
const gradient = 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white'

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

function Ring({ percent }) {
  return (
    <div className="grid size-20 shrink-0 place-items-center rounded-full"
      style={{ background: `conic-gradient(#4f46e5 ${percent * 3.6}deg, #e2e8f0 0deg)` }}>
      <div className="grid size-16 place-items-center rounded-full bg-white text-sm font-bold">{percent}%</div>
    </div>
  )
}

function Modal({ title, onClose, children }) {
  return (
    <div className="fixed inset-0 z-20 grid place-items-center bg-slate-950/50 p-4 backdrop-blur-sm">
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

export default function Warehouses({ onOpen }) {
  const [rows, setRows] = useState([])
  const [form, setForm] = useState(null)
  const [doomed, setDoomed] = useState(null)
  const [query, setQuery] = useState('')
  const [tab, setTab] = useState('All')
  const [error, setError] = useState('')

  const load = () =>
    fetch('/api/warehouses')
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error('Unable to load warehouses'))))
      .then(setRows)
      .catch((e) => setError(e.message))

  useEffect(() => { load() }, [])

  async function send(url, method, body) {
    setError('')
    const res = await fetch(url, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: body && JSON.stringify(body),
    })
    if (res.ok) await load()
    else setError((await res.json().catch(() => ({}))).message || 'Something went wrong')
    setForm(null)
    setDoomed(null)
  }

  function save(e) {
    e.preventDefault()
    send(form.id ? `/api/warehouses/${form.id}` : '/api/warehouses', form.id ? 'PUT' : 'POST', form)
  }

  const items = rows.reduce((n, w) => n + w.items, 0)
  const alerts = rows.reduce((n, w) => n + w.outOfStock, 0)
  const shown = rows.filter((w) =>
    `${w.name} ${w.address ?? ''}`.toLowerCase().includes(query.toLowerCase()) &&
    (tab === 'All' || w.outOfStock > 0))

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
            <button onClick={() => setForm(empty)} className="flex items-center gap-2 rounded-2xl bg-white px-5 py-3 font-semibold text-indigo-700 shadow-lg hover:scale-105">
              <Plus size={18} /> New warehouse
            </button>
          </div>
        </div>
      </header>

      <main className="relative mx-auto -mt-16 max-w-6xl px-6">
        <section className="grid gap-5 sm:grid-cols-3">
          <Stat icon={Boxes} label="Warehouses" value={rows.length} color="bg-indigo-100 text-indigo-600" />
          <Stat icon={Package} label="Stock records" value={items} color="bg-sky-100 text-sky-600" />
          <Stat icon={TriangleAlert} label="Stock alerts" value={alerts} color="bg-amber-100 text-amber-600" />
        </section>

        <div className="my-8 flex flex-wrap items-center gap-4 print:hidden">
          <label className="flex min-w-64 flex-1 items-center gap-3 rounded-2xl bg-white px-5 shadow-sm">
            <Search size={18} className="text-slate-400" />
            <input aria-label="Search" placeholder="Search by name or address" className="w-full py-3 outline-none"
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
          {shown.map((w) => {
            const health = w.items ? Math.floor(((w.items - w.outOfStock) / w.items) * 100) : 0
            return (
              <article key={w.id} className="group rounded-3xl bg-white p-6 shadow-sm transition hover:-translate-y-2 hover:shadow-2xl hover:shadow-indigo-900/10">
                <div className="flex items-center justify-between gap-3">
                  <span className={`${gradient} rounded-2xl p-3`}><Boxes size={24} /></span>
                  <Ring percent={health} />
                </div>
                <h2 className="mt-5 text-lg font-bold text-slate-900">{w.name}</h2>
                <p className="mt-1 flex items-center gap-1 text-sm text-slate-500"><MapPin size={14} /> {w.address || 'No address'}</p>
                <div className="mt-5 grid grid-cols-2 gap-3 text-sm">
                  <div className="rounded-2xl bg-slate-50 p-3">
                    <p className="text-xl font-bold">{w.items}</p><p className="text-slate-500">Stock items</p>
                  </div>
                  <div className={`rounded-2xl p-3 ${w.outOfStock ? 'bg-amber-50 text-amber-700' : 'bg-emerald-50 text-emerald-700'}`}>
                    <p className="text-xl font-bold">{w.outOfStock}</p><p>Out of stock</p>
                  </div>
                </div>
                <div className="mt-5 flex gap-2 print:hidden">
                  <button onClick={() => onOpen(w)} className={`${gradient} flex flex-1 items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-medium`}>
                    <LogIn size={16} /> Log in
                  </button>
                  <button aria-label={`Edit ${w.name}`} onClick={() => setForm(w)} className="rounded-xl bg-indigo-50 px-3 text-indigo-700 hover:bg-indigo-100">
                    <Pencil size={18} />
                  </button>
                  <button aria-label={`Delete ${w.name}`} onClick={() => setDoomed(w)} className="rounded-xl px-3 text-slate-400 hover:bg-red-50 hover:text-red-600">
                    <Trash2 size={18} />
                  </button>
                </div>
              </article>
            )
          })}
        </div>
        {!shown.length && <p className="py-16 text-center text-slate-500">No warehouses found</p>}
      </main>

      {form && (
        <Modal title={form.id ? 'Edit warehouse' : 'New warehouse'} onClose={() => setForm(null)}>
          <form onSubmit={save} className="space-y-4">
            <label className="block text-sm font-medium">Name
              <input required autoFocus className={input} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </label>
            <label className="block text-sm font-medium">Address
              <input className={input} value={form.address ?? ''} onChange={(e) => setForm({ ...form, address: e.target.value })} />
            </label>
            <button className={`${gradient} w-full rounded-2xl py-3 font-semibold`}>Save warehouse</button>
          </form>
        </Modal>
      )}

      {doomed && (
        <Modal title="Delete warehouse?" onClose={() => setDoomed(null)}>
          <p className="text-slate-600">{doomed.name} will be permanently removed.</p>
          <button onClick={() => send(`/api/warehouses/${doomed.id}`, 'DELETE')} className="mt-5 w-full rounded-2xl bg-red-600 py-3 font-semibold text-white">
            Delete
          </button>
        </Modal>
      )}
    </div>
  )
}