import { useEffect, useState } from 'react'

const input = 'w-full rounded-xl border border-slate-200 bg-white px-3 py-2'
const button = 'rounded-xl bg-indigo-600 px-4 py-2 font-medium text-white'
const TYPES = { NORMAL: 'border-slate-300', COLD: 'border-sky-500', HAZARDOUS: 'border-red-500', FRAGILE: 'border-amber-500' }
const blank = { zone: '', rack: '', code: '', type: 'NORMAL', capacity: '' }

export default function LocationsPage({ url, token }) {
  const [data, setData] = useState({ bins: [], products: [] })
  const [form, setForm] = useState(blank)
  const [picked, setPicked] = useState(null)
  const [productId, setProductId] = useState('')
  const [type, setType] = useState('NORMAL')
  const [quantity, setQuantity] = useState('')
  const [error, setError] = useState('')

  async function call(path = '', method = 'GET', body) {
    const res = await fetch(`${url}/locations${path}`, {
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

  async function send(path, method, body) {
    setError('')
    try { await call(path, method, body); await load(); return true }
    catch (e) { setError(e.message); return false }
  }

  const bin = data.bins.find((b) => b.id === picked)
  const product = data.products.find((p) => String(p.id) === productId)
  const has = (b) => b.items.some((i) => String(i.productId) === productId)
  const suggested = product
    ? data.bins.filter((b) => b.type === type && b.used < b.capacity)
        .sort((a, b) => has(b) - has(a) || (b.capacity - b.used) - (a.capacity - a.used))
        .slice(0, 3).map((b) => b.id)
    : []
  const zones = [...new Set(data.bins.map((b) => b.zone))]

  return (
    <div className="space-y-4">
      {error && <p role="alert" className="rounded-2xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}

      <form className="grid gap-2 rounded-3xl bg-white p-4 shadow sm:grid-cols-6"
        onSubmit={async (e) => { e.preventDefault(); if (await send('/bins', 'POST', form)) setForm({ ...form, code: '' }) }}>
        {[['zone', 'Zone (A)'], ['rack', 'Rack (R1)'], ['code', 'Bin (B01)'], ['capacity', 'Capacity']].map(([key, label]) => (
          <input key={key} required aria-label={label} placeholder={label} className={input}
            type={key === 'capacity' ? 'number' : 'text'} min="1" maxLength={20}
            value={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.value })} />
        ))}
        <select aria-label="Storage type" className={input} value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
          {Object.keys(TYPES).map((t) => <option key={t}>{t}</option>)}
        </select>
        <button className={button}>Add bin</button>
      </form>

      <div className="grid gap-2 rounded-3xl bg-white p-4 shadow sm:grid-cols-2">
        <select aria-label="Product to put away" className={input} value={productId} onChange={(e) => setProductId(e.target.value)}>
          <option value="">Choose a product to put away</option>
          {data.products.map((p) => <option key={p.id} value={p.id}>{p.name} (not placed: {p.unplaced})</option>)}
        </select>
        <select aria-label="Needed storage" className={input} value={type} onChange={(e) => setType(e.target.value)}>
          {Object.keys(TYPES).map((t) => <option key={t}>{t}</option>)}
        </select>
        {product && <p className="text-sm text-slate-600 sm:col-span-2">
          {product.unplaced < 0 ? `Bins show ${-product.unplaced} more than current stock. Reduce a bin.`
            : suggested.length ? 'Suggested bins are highlighted. Click one to place stock.' : `No ${type} bin has free space.`}
        </p>}
      </div>

      {!data.bins.length && <p className="rounded-3xl bg-white p-10 text-center text-slate-500">No bins yet. Add the first one above.</p>}
      {zones.map((zone) => (
        <section key={zone} className="rounded-3xl bg-white p-4 shadow">
          <h2 className="mb-2 font-bold">Zone {zone}</h2>
          {[...new Set(data.bins.filter((b) => b.zone === zone).map((b) => b.rack))].map((rack) => (
            <div key={rack} className="mb-3 flex flex-wrap items-end gap-2 border-b-4 border-slate-700 pb-1">
              <span className="w-12 font-semibold">{rack}</span>
              {data.bins.filter((b) => b.zone === zone && b.rack === rack).map((b) => (
                <button key={b.id} onClick={() => { setPicked(b.id); setQuantity('') }} title={`${b.type}: ${b.used} of ${b.capacity}`}
                  className={`relative h-20 w-24 overflow-hidden rounded-t-lg border-2 ${TYPES[b.type]} ${suggested.includes(b.id) ? 'ring-4 ring-emerald-400' : ''} ${picked === b.id ? 'bg-indigo-50' : ''}`}>
                  <span className="absolute inset-x-0 bottom-0 bg-indigo-200" style={{ height: `${Math.min(100, (b.used / b.capacity) * 100)}%` }} />
                  <span className="relative block font-bold">{b.code}</span>
                  <span className="relative block text-xs">{b.used}/{b.capacity}</span>
                </button>
              ))}
            </div>
          ))}
        </section>
      ))}

      {bin && (
        <section className="sticky bottom-0 rounded-3xl border border-indigo-200 bg-white p-4 shadow-2xl">
          <div className="flex justify-between">
            <h2 className="font-bold">{bin.zone}-{bin.rack}-{bin.code} ({bin.type.toLowerCase()})</h2>
            <button onClick={() => setPicked(null)}>Close</button>
          </div>
          {bin.items.map((i) => (
            <p key={i.productId} className="flex justify-between py-1 text-sm">
              <span>{i.name}: <b>{i.quantity}</b></span>
              <button className="text-red-600" onClick={() => send(`/bins/${bin.id}/stock`, 'PUT', { productId: i.productId, quantity: 0 })}>Take out</button>
            </p>
          ))}
          {product ? (
            <form className="mt-2 flex gap-2" onSubmit={async (e) => {
              e.preventDefault()
              const current = bin.items.find((i) => String(i.productId) === productId)?.quantity ?? 0
              if (await send(`/bins/${bin.id}/stock`, 'PUT', { productId, quantity: current + Number(quantity) })) setQuantity('')
            }}>
              <input required type="number" min="0.001" step="0.001" className={input} placeholder={`Quantity of ${product.name}`}
                value={quantity} onChange={(e) => setQuantity(e.target.value)} />
              <button className={button}>Place</button>
            </form>
          ) : <p className="text-sm text-slate-500">Choose a product above to place it here.</p>}
          {!bin.items.length && <button className="mt-2 text-sm text-red-600" onClick={() => send(`/bins/${bin.id}`, 'DELETE')}>Delete empty bin</button>}
        </section>
      )}
    </div>
  )
}