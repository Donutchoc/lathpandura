import { useEffect, useState } from 'react'
import { PackageCheck, Truck, TriangleAlert, X, ClipboardList } from 'lucide-react'

const input = 'w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 outline-none focus:border-indigo-500 focus:bg-white'
const STATUS = {
  RECEIVED: 'bg-emerald-100 text-emerald-800',
  REJECTED: 'bg-red-100 text-red-700',
  PENDING: 'bg-amber-100 text-amber-800',
}
const today = () => new Date().toISOString().slice(0, 10)

export default function InboundPage({ url, token }) {
  const [data, setData] = useState({ orders: [], receipts: [] })
  const [form, setForm] = useState(null)
  const [error, setError] = useState('')
  const [formError, setFormError] = useState('')
  const [notice, setNotice] = useState('')

  async function call(path, method = 'GET', body) {
    const res = await fetch(`${url}/inbound${path}`, {
      method,
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: body && JSON.stringify(body),
    })
    const text = await res.text()
    const json = text ? JSON.parse(text) : null
    if (!res.ok) throw new Error(json?.message || 'Request failed')
    return json
  }

  const load = () => call('').then(setData).catch((e) => setError(e.message))
  useEffect(() => { load() }, [])

  function open(order) {
    setFormError('')
    setForm({
      order,
      invoiceNumber: '',
      invoiceDate: today(),
      unitCost: '',
      invoicedQuantity: String(order.remaining),
      receivedQuantity: String(order.remaining),
      damagedQuantity: '0',
    })
  }

  async function submit(e) {
    e.preventDefault()
    setFormError('')
    try {
      const { order, ...fields } = form
      const result = await call('/receive', 'POST', { orderId: order.id, ...fields })
      setForm(null)
      setNotice(`Goods received. Stock increased by ${result.goodQuantity} ${order.unit}.`)
      setError('')
      await load()
    } catch (err) {
      setFormError(err.message)
    }
  }

  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value })
  const good = form ? Number(form.receivedQuantity || 0) - Number(form.damagedQuantity || 0) : 0
  const mismatch = form && Number(form.invoicedQuantity) !== Number(form.receivedQuantity)

  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="flex items-center justify-between rounded-3xl bg-white p-5 shadow-lg shadow-slate-300/40">
          <div><p className="text-sm text-slate-500">Deliveries expected</p><p className="text-3xl font-bold">{data.orders.length}</p></div>
          <span className="rounded-2xl bg-amber-100 p-3 text-amber-600"><Truck size={22} /></span>
        </div>
        <div className="flex items-center justify-between rounded-3xl bg-white p-5 shadow-lg shadow-slate-300/40">
          <div><p className="text-sm text-slate-500">Goods receipts (GRN)</p><p className="text-3xl font-bold">{data.receipts.length}</p></div>
          <span className="rounded-2xl bg-emerald-100 p-3 text-emerald-600"><PackageCheck size={22} /></span>
        </div>
      </div>

      {error && <p role="alert" className="rounded-2xl bg-red-50 p-4 text-sm text-red-700">{error}</p>}
      {notice && <p role="status" className="rounded-2xl bg-emerald-50 p-4 text-sm text-emerald-700">{notice}</p>}

      <section className="rounded-3xl bg-white p-6 shadow-lg shadow-slate-300/40">
        <h2 className="mb-4 font-bold text-slate-900">Expected deliveries</h2>
        {!data.orders.length && <p className="text-sm text-slate-500">No open orders. Record a phone order in Suppliers first.</p>}
        <ul className="grid gap-4 md:grid-cols-2">
          {data.orders.map((o) => (
            <li key={o.id} className="rounded-2xl border border-slate-100 p-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-semibold">{o.product}</p>
                  <p className="text-sm text-slate-500">{o.supplier} · ordered {o.date}</p>
                </div>
                <p className="text-right text-sm"><b className="text-lg">{o.remaining}</b> {o.unit}<br />still due</p>
              </div>
              <div className="mt-3 h-2 rounded-full bg-slate-100">
                <div className="h-2 rounded-full bg-emerald-500" style={{ width: `${Math.min(100, (o.received / o.ordered) * 100)}%` }} />
              </div>
              <p className="mt-1 text-xs text-slate-500">{o.received} of {o.ordered} {o.unit} received</p>
              <button onClick={() => open(o)}
                className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 py-2.5 text-sm font-semibold text-white">
                <PackageCheck size={16} /> Receive goods
              </button>
            </li>
          ))}
        </ul>
      </section>

      <section className="overflow-x-auto rounded-3xl bg-white p-6 shadow-lg shadow-slate-300/40">
        <h2 className="mb-4 flex items-center gap-2 font-bold text-slate-900"><ClipboardList size={18} /> Receipt history</h2>
        {!data.receipts.length && <p className="text-sm text-slate-500">No goods received yet</p>}
        {!!data.receipts.length && (
          <table className="w-full text-left text-sm">
            <thead className="text-xs uppercase tracking-wide text-slate-500">
              <tr><th className="p-2">GRN</th><th className="p-2">Date</th><th className="p-2">Supplier / invoice</th><th className="p-2">Product</th>
                <th className="p-2">Invoiced</th><th className="p-2">Received</th><th className="p-2">Damaged</th><th className="p-2">Status</th></tr>
            </thead>
            <tbody>
              {data.receipts.map((r) => (
                <tr key={r.id} className="border-t border-slate-100">
                  <td className="p-2 font-medium">#{r.id}</td>
                  <td className="p-2">{r.date}</td>
                  <td className="p-2">{r.supplier}<br /><span className="text-slate-500">{r.invoiceNumber}</span></td>
                  <td className="p-2">{r.product}</td>
                  <td className="p-2">{r.invoiced} {r.unit}</td>
                  <td className="p-2">{r.received} {r.unit}</td>
                  <td className={`p-2 ${r.damaged > 0 ? 'font-semibold text-red-600' : ''}`}>{r.damaged}</td>
                  <td className="p-2"><span className={`rounded-full px-3 py-0.5 text-xs font-semibold ${STATUS[r.status] ?? ''}`}>{r.status}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      {form && (
        <div className="fixed inset-0 z-20 grid place-items-center overflow-y-auto bg-slate-950/50 p-4 backdrop-blur-sm">
          <form onSubmit={submit} role="dialog" aria-label="Receive goods" className="w-full max-w-lg space-y-3 rounded-3xl bg-white p-7 shadow-2xl">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-xl font-bold">Receive goods</h2>
                <p className="text-sm text-slate-500">{form.order.product} from {form.order.supplier}. Still due: {form.order.remaining} {form.order.unit}</p>
              </div>
              <button type="button" aria-label="Close" onClick={() => setForm(null)}><X size={20} /></button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <label className="block text-sm font-medium">Supplier invoice no.
                <input required className={`${input} mt-1`} value={form.invoiceNumber} onChange={set('invoiceNumber')} autoFocus />
              </label>
              <label className="block text-sm font-medium">Invoice date
                <input required type="date" className={`${input} mt-1`} value={form.invoiceDate} onChange={set('invoiceDate')} />
              </label>
              <label className="block text-sm font-medium">Unit cost (LKR)
                <input required type="number" min="0" step="0.01" className={`${input} mt-1`} value={form.unitCost} onChange={set('unitCost')} />
              </label>
              <label className="block text-sm font-medium">Quantity on invoice
                <input required type="number" min="0.001" step="0.001" className={`${input} mt-1`} value={form.invoicedQuantity} onChange={set('invoicedQuantity')} />
              </label>
              <label className="block text-sm font-medium">Actually received
                <input required type="number" min="0.001" step="0.001" className={`${input} mt-1`} value={form.receivedQuantity} onChange={set('receivedQuantity')} />
              </label>
              <label className="block text-sm font-medium">Damaged / rejected
                <input required type="number" min="0" step="0.001" className={`${input} mt-1`} value={form.damagedQuantity} onChange={set('damagedQuantity')} />
              </label>
            </div>

            {mismatch && (
              <p className="flex items-center gap-2 rounded-xl bg-amber-50 p-3 text-sm text-amber-800">
                <TriangleAlert size={16} /> Received quantity does not match the invoice. Check the delivery.
              </p>
            )}
            <p className="rounded-xl bg-slate-50 p-3 text-sm">
              Stock will increase by <b>{good > 0 ? good : 0}</b> {form.order.unit}
            </p>
            {formError && <p role="alert" className="text-sm text-red-600">{formError}</p>}
            <button className="w-full rounded-2xl bg-gradient-to-r from-blue-600 to-indigo-600 py-3 font-semibold text-white">
              Confirm and add to stock
            </button>
          </form>
        </div>
      )}
    </div>
  )
}