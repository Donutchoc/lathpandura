import { useEffect, useState } from 'react'
import { Truck, PackageCheck, Phone, MapPin, User, CalendarDays, ClipboardList, TriangleAlert } from 'lucide-react'

const today = () => new Date().toISOString().slice(0, 10)

function DispatchCard({ order: o, onDispatch }) {
  const [picked, setPicked] = useState(false)
  const [packed, setPacked] = useState(false)
  const short = o.items.some((i) => i.inStock < i.quantity)
  const due = o.requiredDate < today() ? ['Overdue', 'bg-red-100 text-red-700']
    : o.requiredDate === today() ? ['Due today', 'bg-amber-100 text-amber-800']
    : ['Scheduled', 'bg-slate-100 text-slate-600']

  return (
    <article className="rounded-3xl bg-white p-6 shadow-lg shadow-slate-300/40">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900">{o.customerName}</h2>
          <p className="flex items-center gap-1.5 text-sm text-slate-500"><MapPin size={14} /> {o.customerAddress || 'No address'}</p>
          {o.customerPhone && (
            <a href={`tel:${o.customerPhone}`} className="flex items-center gap-1.5 text-sm text-emerald-700 underline"><Phone size={14} /> {o.customerPhone}</a>
          )}
        </div>
        <span className={`rounded-full px-3 py-1 text-xs font-semibold ${due[1]}`}>{due[0]}</span>
      </div>

      <div className="mt-3 flex flex-wrap gap-x-6 gap-y-1 text-sm text-slate-600">
        <span className="flex items-center gap-1.5"><CalendarDays size={15} /> Required <b>{o.requiredDate}</b></span>
        <span className="flex items-center gap-1.5"><User size={15} /> Sales rep: {o.repName}</span>
      </div>

      <p className="mt-4 text-sm font-semibold text-slate-500">Pick list</p>
      <ul className="mt-1 divide-y divide-slate-100 rounded-2xl border border-slate-100">
        {o.items.map((i) => (
          <li key={i.productId} className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm">
            <span className="font-medium">{i.product}</span>
            <span><b>{i.quantity}</b> {i.unit} <span className={i.inStock < i.quantity ? 'text-red-600' : 'text-slate-400'}>(in stock {i.inStock})</span></span>
          </li>
        ))}
      </ul>

      {short && (
        <p className="mt-3 flex items-center gap-2 rounded-xl bg-red-50 p-3 text-sm text-red-700">
          <TriangleAlert size={16} /> Stock is lower than this order. Check the inventory before dispatching.
        </p>
      )}

      <div className="mt-4 space-y-2 text-sm">
        <label className="flex items-center gap-2"><input type="checkbox" checked={picked} onChange={(e) => setPicked(e.target.checked)} /> All items picked</label>
        <label className="flex items-center gap-2"><input type="checkbox" checked={packed} onChange={(e) => setPacked(e.target.checked)} /> Packed and labelled</label>
      </div>
      <button disabled={!picked || !packed || short} onClick={() => onDispatch(o)}
        className="mt-4 flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-blue-600 to-indigo-600 py-3 font-semibold text-white shadow-lg disabled:opacity-40">
        <Truck size={18} /> Approve dispatch
      </button>
    </article>
  )
}

export default function OutboundPage({ url, token, onChanged }) {
  const [data, setData] = useState({ ready: [], dispatched: [] })
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  async function call(path, method = 'GET') {
    const res = await fetch(`${url}/outbound${path}`, {
      method,
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    })
    const text = await res.text()
    const json = text ? JSON.parse(text) : null
    if (!res.ok) throw new Error(json?.message || 'Request failed')
    return json
  }

  const load = () => call('').then(setData).catch((e) => setError(e.message))
  useEffect(() => { load() }, [])

  async function dispatch(order) {
    if (!window.confirm(`Dispatch the order for ${order.customerName}? Stock will be deducted.`)) return
    setError('')
    setNotice('')
    try {
      const result = await call(`/${order.id}/dispatch`, 'POST')
      setNotice(result?.orderManagers === 0
        ? 'Dispatched and stock deducted. The sales rep was notified. No order manager user exists yet.'
        : 'Dispatched and stock deducted. The sales rep and order manager were notified.')
    } catch (e) {
      setError(e.message)
    }
    await load()
    onChanged?.()
  }

  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="flex items-center justify-between rounded-3xl bg-white p-5 shadow-lg shadow-slate-300/40">
          <div><p className="text-sm text-slate-500">Ready to dispatch</p><p className="text-3xl font-bold">{data.ready.length}</p></div>
          <span className="rounded-2xl bg-indigo-100 p-3 text-indigo-600"><Truck size={22} /></span>
        </div>
        <div className="flex items-center justify-between rounded-3xl bg-white p-5 shadow-lg shadow-slate-300/40">
          <div><p className="text-sm text-slate-500">Recently dispatched</p><p className="text-3xl font-bold">{data.dispatched.length}</p></div>
          <span className="rounded-2xl bg-emerald-100 p-3 text-emerald-600"><PackageCheck size={22} /></span>
        </div>
      </div>

      {error && <p role="alert" className="rounded-2xl bg-red-50 p-4 text-sm text-red-700">{error}</p>}
      {notice && <p role="status" className="rounded-2xl bg-emerald-50 p-4 text-sm text-emerald-700">{notice}</p>}

      {!data.ready.length && (
        <div className="grid place-items-center rounded-3xl bg-white/70 py-14 text-slate-500">
          <Truck size={34} className="mb-2 text-slate-300" /> Nothing waiting. Approve a request in Stock Requests first.
        </div>
      )}
      <div className="grid gap-5 xl:grid-cols-2">
        {data.ready.map((o) => <DispatchCard key={o.id} order={o} onDispatch={dispatch} />)}
      </div>

      <section className="rounded-3xl bg-white p-6 shadow-lg shadow-slate-300/40">
        <h2 className="mb-3 flex items-center gap-2 font-bold text-slate-900"><ClipboardList size={18} /> Recently dispatched</h2>
        {!data.dispatched.length && <p className="text-sm text-slate-500">Nothing dispatched yet</p>}
        <ul className="divide-y divide-slate-100 text-sm">
          {data.dispatched.map((o) => (
            <li key={o.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
              <span><b>{o.customerName}</b>: {o.items.map((i) => `${i.product} × ${i.quantity}`).join(', ')}</span>
              <span className="text-slate-500">{o.updatedAt}</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}