import { useEffect, useState } from 'react'
import { Plus, Search, X } from 'lucide-react'

const input = 'w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 outline-none focus:border-indigo-500 focus:bg-white'
const emptyForm = { name: '', brand: '', category: '', unit: '', price: '', openingStock: '' }

export default function InventoryPage({ url, token }) {
  const [data, setData] = useState({ products: [], brands: [], categories: [] })
  const [form, setForm] = useState(null)
  const [edits, setEdits] = useState({})
  const [query, setQuery] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  async function call(path, method = 'GET', body) {
    const res = await fetch(`${url}/inventory${path}`, {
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

  async function run(action, success) {
    setError('')
    setNotice('')
    try {
      await action()
      setNotice(success)
      await load()
      return true
    } catch (e) {
      setError(e.message)
      return false
    }
  }

  async function addProduct(e) {
    e.preventDefault()
    if (await run(() => call('/products', 'POST', form), 'Product added')) setForm(null)
  }

  async function saveStock(p) {
    const ok = await run(() => call(`/stock/${p.id}`, 'PUT', { quantity: edits[p.id] }), `${p.name} stock updated`)
    if (ok) setEdits(({ [p.id]: _, ...rest }) => rest)
  }

  const shown = data.products.filter((p) =>
    `${p.name} ${p.brand} ${p.category}`.toLowerCase().includes(query.toLowerCase()))

  const field = (key, label, props = {}) => (
    <label className="block text-sm font-medium">{label}
      <input required={key !== 'openingStock'} className={`${input} mt-1`} value={form[key]} {...props}
        onChange={(e) => setForm({ ...form, [key]: e.target.value })} />
    </label>
  )

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <label className="flex flex-1 items-center gap-2 rounded-2xl bg-white px-4 shadow-sm">
          <Search size={16} className="text-slate-400" />
          <input aria-label="Search products" placeholder="Search by product, brand or category"
            className="w-full py-3 outline-none" value={query} onChange={(e) => setQuery(e.target.value)} />
        </label>
        <button onClick={() => setForm(emptyForm)}
          className="flex items-center gap-2 rounded-2xl bg-gradient-to-r from-blue-600 to-indigo-600 px-5 py-3 font-semibold text-white shadow-lg">
          <Plus size={18} /> Add product
        </button>
      </div>

      {error && <p role="alert" className="rounded-2xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      {notice && <p role="status" className="rounded-2xl bg-emerald-50 p-3 text-sm text-emerald-700">{notice}</p>}

      <div className="overflow-x-auto rounded-3xl bg-white p-2 shadow-lg">
        <table className="w-full text-left text-sm">
          <thead className="text-xs uppercase tracking-wide text-slate-500">
            <tr>
              <th className="p-3">Product</th><th className="p-3">Brand</th><th className="p-3">Category</th>
              <th className="p-3">Price (LKR)</th><th className="p-3">Stock</th><th className="p-3" />
            </tr>
          </thead>
          <tbody>
            {shown.map((p) => {
              const stock = Number(p.stock)
              const changed = edits[p.id] !== undefined && Number(edits[p.id]) !== stock
              return (
                <tr key={p.id} className="border-t border-slate-100">
                  <td className="p-3 font-medium">{p.name}</td>
                  <td className="p-3">{p.brand}</td>
                  <td className="p-3">{p.category}</td>
                  <td className="p-3">{Number(p.price).toLocaleString('en-LK', { minimumFractionDigits: 2 })}</td>
                  <td className="p-3">
                    <div className="flex items-center gap-2">
                      <input type="number" min="0" step="0.001" aria-label={`Stock for ${p.name}`}
                        className={`w-28 rounded-lg border px-2 py-1.5 ${stock === 0 ? 'border-red-300 bg-red-50' : stock < 10 ? 'border-amber-300 bg-amber-50' : 'border-slate-200'}`}
                        value={edits[p.id] ?? stock}
                        onChange={(e) => setEdits({ ...edits, [p.id]: e.target.value })} />
                      <span className="text-slate-500">{p.unit}</span>
                    </div>
                  </td>
                  <td className="p-3 text-right">
                    {changed && (
                      <button onClick={() => saveStock(p)} className="rounded-lg bg-indigo-600 px-3 py-1.5 text-white">Save</button>
                    )}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
        {!shown.length && <p className="p-8 text-center text-slate-500">No products yet. Use Add product to create one.</p>}
      </div>

      {form && (
        <div className="fixed inset-0 z-20 grid place-items-center bg-slate-950/50 p-4 backdrop-blur-sm">
          <form onSubmit={addProduct} role="dialog" aria-label="Add product"
            className="w-full max-w-md space-y-3 rounded-3xl bg-white p-7 shadow-2xl">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-bold">Add product</h2>
              <button type="button" aria-label="Close" onClick={() => setForm(null)}><X size={20} /></button>
            </div>
            {field('name', 'Product name', { autoFocus: true })}
            {field('brand', 'Brand', { list: 'brands' })}
            {field('category', 'Category', { list: 'categories' })}
            <div className="grid grid-cols-2 gap-3">
              {field('unit', 'Unit (bag, pack...)')}
              {field('price', 'Price (LKR)', { type: 'number', min: '0', step: '0.01' })}
            </div>
            {field('openingStock', 'Opening stock in this warehouse', { type: 'number', min: '0', step: '0.001' })}
            <datalist id="brands">{data.brands.map((b) => <option key={b} value={b} />)}</datalist>
            <datalist id="categories">{data.categories.map((c) => <option key={c} value={c} />)}</datalist>
            <button className="w-full rounded-2xl bg-gradient-to-r from-blue-600 to-indigo-600 py-3 font-semibold text-white">
              Save product
            </button>
          </form>
        </div>
      )}
    </div>
  )
}