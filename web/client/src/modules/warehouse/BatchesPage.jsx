import { useEffect, useState } from 'react'

const input = 'rounded-xl border border-slate-200 bg-white px-3 py-2'
const blank = { productId: '', number: '', expiry: '', quantity: '' }

export default function BatchesPage({ url, token }) {
  const [data, setData] = useState({ batches: [], products: [] })
  const [form, setForm] = useState(blank)
  const [tab, setTab] = useState('All')
  const [open, setOpen] = useState(null)
  const [error, setError] = useState('')

  async function call(path = '', method = 'GET', body) {
    const res = await fetch(`${url}/batches${path}`, {
      method,
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: body && JSON.stringify(body),
    })
    const text = await res.text()
    const json = text ? JSON.parse(text) : null
    if (!res.ok) throw new Error(json?.message || 'Request failed')
    return json
  }
  const load = () => call().then(setData).catch((e) => setError(e.message))
  useEffect(() => { load() }, [])

  async function send(path, body) {
    setError('')
    try { await call(path, 'POST', body); await load(); return true }
    catch (e) { setError(e.message); return false }
  }

  const filters = {
    All: () => true,
    'Expiring in 30 days': (b) => b.quantity > 0 && b.days >= 0 && b.days <= 30,
    Expired: (b) => b.quantity > 0 && b.days < 0,
  }
  const shown = data.batches.filter(filters[tab])
  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value })

  return (
    <div className="space-y-4">
      <form className="grid gap-2 rounded-3xl bg-white p-4 shadow sm:grid-cols-5"
        onSubmit={async (e) => { e.preventDefault(); if (await send('', form)) setForm(blank) }}>
        <select required aria-label="Product" className={input} value={form.productId} onChange={set('productId')}>
          <option value="">Product</option>
          {data.products.map((p) => <option key={p.id} value={p.id}>{p.name} (no batch: {p.unbatched})</option>)}
        </select>
        <input required aria-label="Batch number" placeholder="Batch number" maxLength={50} className={input} value={form.number} onChange={set('number')} />
        <input required aria-label="Expiry date" type="date" className={input} value={form.expiry} onChange={set('expiry')} />
        <input required aria-label="Quantity" type="number" min="0.001" step="0.001" placeholder="Quantity" className={input} value={form.quantity} onChange={set('quantity')} />
        <button className="rounded-xl bg-indigo-600 px-4 py-2 font-medium text-white">Add batch</button>
      </form>

      <div className="flex flex-wrap gap-2">
        {Object.keys(filters).map((key) => (
          <button key={key} onClick={() => setTab(key)}
            className={`rounded-xl px-4 py-2 text-sm ${tab === key ? 'bg-indigo-600 text-white' : 'bg-white'}`}>
            {key} ({data.batches.filter(filters[key]).length})
          </button>
        ))}
      </div>
      {error && <p role="alert" className="rounded-2xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      {data.products.filter((p) => p.unbatched < 0).map((p) => (
        <p key={p.id} className="rounded-2xl bg-amber-50 p-3 text-sm text-amber-800">{p.name}: batches show {-p.unbatched} more than current stock.</p>
      ))}

      <ul className="space-y-2">
        {shown.map((b) => (
          <li key={b.id} className={`rounded-2xl border-l-8 bg-white p-4 shadow-sm ${b.days < 0 ? 'border-red-500' : b.days <= 30 ? 'border-amber-400' : 'border-emerald-500'}`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="font-semibold">{b.product}</p>
                <p className="text-sm text-slate-500">Batch {b.number}, expires {b.expiry} {b.days < 0 ? '(expired)' : `(${b.days} days left)`}</p>
              </div>
              <div className="flex items-center gap-3 text-sm">
                <b className="text-lg">{b.quantity}</b>
                <button className="text-indigo-700" onClick={() => setOpen(open === b.id ? null : b.id)}>Trace</button>
                {b.days < 0 && b.quantity > 0 && (
                  <button className="text-red-600" onClick={() => window.confirm(`Remove expired batch ${b.number} from stock?`) && send(`/${b.id}/write-off`)}>Remove</button>
                )}
              </div>
            </div>
            {open === b.id && (
              <ul className="mt-2 border-t border-slate-100 pt-2 text-sm text-slate-600">
                {!b.issues.length && <li>Nothing issued from this batch yet.</li>}
                {b.issues.map((i) => <li key={i.id}>{i.date}: {i.quantity} {i.customer ? `to ${i.customer}` : 'removed as expired'}</li>)}
              </ul>
            )}
          </li>
        ))}
      </ul>
      {!shown.length && <p className="rounded-3xl bg-white p-10 text-center text-slate-500">No batches here</p>}
    </div>
  )
}