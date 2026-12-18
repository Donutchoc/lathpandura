import { useEffect, useState } from 'react'
import { Phone, PackagePlus, UserPlus, ClipboardList, X, Truck, TriangleAlert } from 'lucide-react'

const input = 'w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 outline-none transition focus:border-indigo-500 focus:bg-white focus:ring-4 focus:ring-indigo-100'
const primary = 'flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-blue-600 to-indigo-600 py-3 font-semibold text-white shadow-lg shadow-indigo-600/25 transition hover:scale-[1.01]'
const badge = {
  ORDERED: 'bg-amber-100 text-amber-800',
  RECEIVED: 'bg-emerald-100 text-emerald-800',
  CANCELLED: 'bg-slate-200 text-slate-600',
}
const emptyOrder = { supplierId: '', productId: '', quantity: '' }

function Card({ icon: Icon, title, hint, children }) {
  return (
    <section className="overflow-hidden rounded-3xl bg-white shadow-lg shadow-slate-300/40">
      <div className="flex items-center gap-3 border-b border-slate-100 px-6 py-4">
        <span className="rounded-xl bg-indigo-100 p-2.5 text-indigo-600"><Icon size={20} /></span>
        <div>
          <h2 className="font-bold text-slate-900">{title}</h2>
          {hint && <p className="text-xs text-slate-500">{hint}</p>}
        </div>
      </div>
      <div className="p-6">{children}</div>
    </section>
  )
}

export default function SupplierOrders({ url, token }) {
  const [data, setData] = useState({ suppliers: [], products: [], orders: [] })
  const [supplier, setSupplier] = useState({ name: '', phone: '' })
  const [order, setOrder] = useState(emptyOrder)
  const [filter, setFilter] = useState('ALL')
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

  const load = () => call('/supply').then(setData).catch((e) => setError(e.message))
  useEffect(() => { load() }, [])

  async function send(path, method, body, success, done) {
    setError('')
    setNotice('')
    try {
      await call(path, method, body)
      done?.()
      setNotice(success)
      await load()
    } catch (e) {
      setError(e.message)
    }
  }

  const chosenSupplier = data.suppliers.find((s) => String(s.id) === order.supplierId)
  const chosenProduct = data.products.find((p) => String(p.id) === order.productId)
  const count = (status) => data.orders.filter((o) => o.status === status).length
  const shown = data.orders.filter((o) => filter === 'ALL' || o.status === filter)

  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-3">
        {[
          ['Waiting for delivery', count('ORDERED'), 'bg-amber-100 text-amber-600'],
          ['Received', count('RECEIVED'), 'bg-emerald-100 text-emerald-600'],
          ['Suppliers', data.suppliers.length, 'bg-indigo-100 text-indigo-600'],
        ].map(([label, value, tone]) => (
          <div key={label} className="flex items-center justify-between rounded-3xl bg-white p-5 shadow-lg shadow-slate-300/40">
            <div>
              <p className="text-sm text-slate-500">{label}</p>
              <p className="text-3xl font-bold">{value}</p>
            </div>
            <span className={`rounded-2xl p-3 ${tone}`}><Truck size={22} /></span>
          </div>
        ))}
      </div>

      {error && <p role="alert" className="rounded-2xl bg-red-50 p-4 text-sm text-red-700">{error}</p>}
      {notice && <p role="status" className="rounded-2xl bg-emerald-50 p-4 text-sm text-emerald-700">{notice}</p>}

      <div className="grid gap-5 xl:grid-cols-5">
        <div className="space-y-5 xl:col-span-2">
          <Card icon={PackagePlus} title="Record phone order" hint="Call the supplier, then save the order here">
            <form
              className="space-y-3"
              onSubmit={(e) => {
                e.preventDefault()
                send('/orders', 'POST', order, 'Order saved', () => setOrder(emptyOrder))
              }}
            >
              <select required className={input} value={order.productId}
                onChange={(e) => setOrder({ ...order, productId: e.target.value })}>
                <option value="">Select product</option>
                {data.products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
              {chosenProduct && (
                <p className={`flex items-center gap-2 rounded-xl px-3 py-2 text-sm ${Number(chosenProduct.stock) < 10 ? 'bg-amber-50 text-amber-800' : 'bg-slate-50 text-slate-600'}`}>
                  {Number(chosenProduct.stock) < 10 && <TriangleAlert size={16} />}
                  Current stock: <b>{Number(chosenProduct.stock)}</b>
                </p>
              )}

              <select required className={input} value={order.supplierId}
                onChange={(e) => setOrder({ ...order, supplierId: e.target.value })}>
                <option value="">Select supplier</option>
                {data.suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
              {chosenSupplier && (
                <a href={`tel:${chosenSupplier.phone}`}
                  className="flex items-center justify-center gap-2 rounded-xl bg-emerald-50 py-2.5 text-sm font-semibold text-emerald-700 hover:bg-emerald-100">
                  <Phone size={16} /> Call {chosenSupplier.phone}
                </a>
              )}

              <input required type="number" min="0.001" step="0.001" placeholder="Quantity ordered" className={input}
                value={order.quantity} onChange={(e) => setOrder({ ...order, quantity: e.target.value })} />
              <button className={primary}><PackagePlus size={18} /> Save order</button>
            </form>
          </Card>

          <Card icon={UserPlus} title="Add supplier" hint="New suppliers appear in the list above">
            <form
              className="space-y-3"
              onSubmit={(e) => {
                e.preventDefault()
                send('/suppliers', 'POST', supplier, 'Supplier added', () => setSupplier({ name: '', phone: '' }))
              }}
            >
              <input required placeholder="Supplier name" className={input} value={supplier.name}
                onChange={(e) => setSupplier({ ...supplier, name: e.target.value })} />
              <input required placeholder="Phone number" className={input} value={supplier.phone}
                onChange={(e) => setSupplier({ ...supplier, phone: e.target.value })} />
              <button className={primary}><UserPlus size={18} /> Add supplier</button>
            </form>
          </Card>
        </div>

        <div className="xl:col-span-3">
          <Card icon={ClipboardList} title="Order history" hint="Orders placed from this warehouse">
            <div className="mb-4 flex flex-wrap gap-2">
              {[['ALL', 'All'], ['ORDERED', 'Waiting'], ['RECEIVED', 'Received'], ['CANCELLED', 'Cancelled']].map(([key, label]) => (
                <button key={key} onClick={() => setFilter(key)}
                  className={`rounded-xl px-4 py-1.5 text-sm font-medium ${filter === key ? 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}>
                  {label}
                </button>
              ))}
            </div>

            {!shown.length && (
              <div className="grid place-items-center rounded-2xl border border-dashed border-slate-200 py-12 text-center text-slate-500">
                <ClipboardList size={32} className="mb-2 text-slate-300" />
                No orders here yet
              </div>
            )}

            <ul className="space-y-3">
              {shown.map((o) => (
                <li key={o.id} className="rounded-2xl border border-slate-100 p-4 transition hover:shadow-md">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="font-semibold text-slate-900">{o.product}</p>
                      <p className="text-sm text-slate-500">{o.supplier} · {o.date}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-xl font-bold">× {Number(o.quantity)}</p>
                      <span className={`rounded-full px-3 py-0.5 text-xs font-semibold ${badge[o.status]}`}>{o.status}</span>
                    </div>
                  </div>
                  {o.status === 'ORDERED' && (
                    <div className="mt-3 flex flex-wrap items-center gap-3 text-sm">
                      <span className="text-slate-500">
                        {Number(o.received) > 0 ? `${Number(o.received)} received so far. ` : ''}Receive it in the Inbound tab.
                      </span>
                      {Number(o.received) === 0 && (
                        <button onClick={() => send(`/orders/${o.id}`, 'PUT', { status: 'CANCELLED' }, 'Order cancelled')}
                          className="flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-sm text-slate-500 hover:bg-red-50 hover:text-red-600">
                          <X size={15} /> Cancel
                        </button>
                      )}
                    </div>
                  )}
                </li>
              ))}
            </ul>
          </Card>
        </div>
      </div>
    </div>
  )
}