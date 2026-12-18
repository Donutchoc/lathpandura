import { useEffect, useState } from 'react'
import { Phone, User, CalendarDays, CheckCircle2, TriangleAlert, Inbox, Truck } from 'lucide-react'

const input = 'w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 outline-none focus:border-indigo-500 focus:bg-white'
const STATUS = {
  PENDING: ['Needs your reply', 'bg-amber-100 text-amber-800'],
  ARRANGING: ['Arranging with supplier', 'bg-sky-100 text-sky-800'],
  DATE_PROPOSED: ['New date sent', 'bg-violet-100 text-violet-800'],
  APPROVED: ['Approved', 'bg-emerald-100 text-emerald-800'],
  DISPATCHED: ['Dispatched', 'bg-slate-200 text-slate-600'],
  CANCELLED: ['Cancelled', 'bg-slate-200 text-slate-600'],
}
const OPEN = ['PENDING', 'ARRANGING', 'DATE_PROPOSED']
const TABS = [['open', 'Needs action'], ['APPROVED', 'Approved'], ['ALL', 'All']]

function RequestCard({ request: r, suppliers, act }) {
  const [supplierId, setSupplierId] = useState('')
  const [date, setDate] = useState('')
  const supplier = suppliers.find((s) => String(s.id) === supplierId)
  const [label, tone] = STATUS[r.status] ?? [r.status, 'bg-slate-200 text-slate-600']
  const open = OPEN.includes(r.status)

  return (
    <article className="rounded-3xl bg-white p-6 shadow-lg shadow-slate-300/40">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900">{r.customerName}</h2>
          <p className="text-sm text-slate-500">{[r.customerPhone, r.customerAddress].filter(Boolean).join(' · ')}</p>
        </div>
        <span className={`rounded-full px-3 py-1 text-xs font-semibold ${tone}`}>{label}</span>
      </div>

      <div className="mt-3 flex flex-wrap gap-x-6 gap-y-1 text-sm text-slate-600">
        <span className="flex items-center gap-1.5"><CalendarDays size={15} /> Needed by <b>{r.requiredDate}</b></span>
        <span className="flex items-center gap-1.5"><User size={15} /> Sales rep: {r.repName}{r.repPhone ? ` (${r.repPhone})` : ''}</span>
      </div>

      {r.refMessage && (
        <p className="mt-3 rounded-2xl bg-indigo-50 p-3 text-sm text-indigo-900">
          <b>Sales rep notification</b> · {r.sentAt}<br />{r.refMessage}
        </p>
      )}

      <ul className="mt-4 divide-y divide-slate-100 rounded-2xl border border-slate-100">
        {r.items.map((i) => {
          const enough = i.available >= Number(i.quantity)
          return (
            <li key={i.productId} className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm">
              <span className="font-medium">{i.product} <span className="text-slate-500">× {Number(i.quantity)} {i.unit}</span></span>
              <span className={enough ? 'text-emerald-700' : 'font-semibold text-red-600'}>Available: {i.available}</span>
            </li>
          )
        })}
      </ul>

      {open && r.canSupply && (
        <button onClick={() => act(`/${r.id}/approve`, {}, 'Approved. The sales rep and order manager were notified.')}
          className="mt-4 flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-emerald-600 to-teal-600 py-3 font-semibold text-white shadow-lg">
          <CheckCircle2 size={18} /> Approve: we can supply on {r.requiredDate}
        </button>
      )}

      {open && !r.canSupply && (
        <div className="mt-4 space-y-3 rounded-2xl bg-amber-50 p-4">
          <p className="flex items-center gap-2 text-sm font-semibold text-amber-900">
            <TriangleAlert size={16} /> Not enough stock. Call a supplier and check if they can deliver by {r.requiredDate}.
          </p>
          {r.status === 'ARRANGING' && <p className="text-sm text-sky-800">Supplier {r.supplierName} confirmed. Approve here once the stock arrives.</p>}
          {r.status === 'DATE_PROPOSED' && <p className="text-sm text-violet-800">Earliest date sent to the sales rep: {r.proposedDate}</p>}
          <select className={input} value={supplierId} onChange={(e) => setSupplierId(e.target.value)} aria-label="Supplier called">
            <option value="">Select the supplier you called</option>
            {suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
          {supplier && (
            <a href={`tel:${supplier.phone}`} className="flex items-center justify-center gap-2 rounded-xl bg-white py-2.5 text-sm font-semibold text-emerald-700 hover:bg-emerald-50">
              <Phone size={16} /> Call {supplier.phone}
            </a>
          )}
          <button disabled={!supplierId}
            onClick={() => act(`/${r.id}/supplier-reply`, { supplierId, canSupply: true }, 'Sales rep notified: stock is being arranged.')}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-sky-600 py-2.5 text-sm font-semibold text-white disabled:opacity-40">
            <Truck size={16} /> Supplier can deliver on time
          </button>
          <div className="flex gap-2">
            <input type="date" min={r.requiredDate} className={input} value={date} onChange={(e) => setDate(e.target.value)} aria-label="Earliest possible date" />
            <button disabled={!supplierId || !date}
              onClick={() => act(`/${r.id}/supplier-reply`, { supplierId, canSupply: false, date }, 'Sales rep notified of the new date.')}
              className="shrink-0 rounded-xl bg-violet-600 px-4 text-sm font-semibold text-white disabled:opacity-40">
              Send new date
            </button>
          </div>
        </div>
      )}
    </article>
  )
}

export default function StockRequestsPage({ url, token, onChanged }) {
  const [requests, setRequests] = useState([])
  const [suppliers, setSuppliers] = useState([])
  const [tab, setTab] = useState('open')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  async function call(path, method = 'GET', body) {
    const res = await fetch(url + path, {
      method,
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: body && JSON.stringify(body),
    })
    const text = await res.text()
    const json = text ? JSON.parse(text) : null
    if (!res.ok) throw new Error(json?.message || 'Request failed')
    return json
  }

  async function load() {
    try {
      setRequests(await call('/requests'))
      setSuppliers((await call('/supply')).suppliers)
    } catch (e) {
      setError(e.message)
    }
  }
  useEffect(() => { load() }, [])

  async function act(path, body, success) {
    setError('')
    setNotice('')
    try {
      const result = await call(`/requests${path}`, 'POST', body)
      setNotice(result?.orderManagers === 0
        ? 'Approved and the sales rep was notified. No order manager user exists yet, so no one else was notified.'
        : success)
    } catch (e) {
      setError(e.message)
    }
    await load()
    onChanged?.()
  }

  const shown = requests.filter((r) => tab === 'ALL' || (tab === 'open' ? OPEN.includes(r.status) : r.status === tab))

  return (
    <div className="space-y-4">
      <div className="flex w-fit rounded-2xl bg-white p-1 shadow-sm">
        {TABS.map(([key, label]) => (
          <button key={key} onClick={() => setTab(key)}
            className={`rounded-xl px-5 py-2 text-sm font-medium ${tab === key ? 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white' : 'text-slate-500'}`}>
            {label}
          </button>
        ))}
      </div>
      {error && <p role="alert" className="rounded-2xl bg-red-50 p-4 text-sm text-red-700">{error}</p>}
      {notice && <p role="status" className="rounded-2xl bg-emerald-50 p-4 text-sm text-emerald-700">{notice}</p>}
      {!shown.length && (
        <div className="grid place-items-center rounded-3xl bg-white/70 py-16 text-slate-500">
          <Inbox size={36} className="mb-2 text-slate-300" /> No requests here
        </div>
      )}
      <div className="grid gap-5 xl:grid-cols-2">
        {shown.map((r) => <RequestCard key={r.id} request={r} suppliers={suppliers} act={act} />)}
      </div>
    </div>
  )
}