
import { useEffect, useRef, useState } from 'react'
import { Plus, Search, X, MessageSquare, History } from 'lucide-react'

const input =
  'w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 outline-none focus:border-indigo-500 focus:bg-white'

const emptyForm = {
  name: '',
  brand: '',
  category: '',
  unit: '',
  price: '',
  openingStock: '',
}

export default function InventoryPage({ url, token }) {
  const [data, setData] = useState({
    products: [],
    brands: [],
    categories: [],
  })

  const [history, setHistory] = useState([])
  const [form, setForm] = useState(null)
  const [stockEdits, setStockEdits] = useState({})
  const [priceEdits, setPriceEdits] = useState({})
  const [query, setQuery] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  // Change confirmation modal
  const [selectedProduct, setSelectedProduct] = useState(null)
  const [comment, setComment] = useState('')

  // Prevent rapid repeated clicks before React updates.
  const [isSaving, setIsSaving] = useState(false)
  const saveLock = useRef(false)

  // API request helper
  async function call(path, method = 'GET', body) {
    const res = await fetch(`${url}/inventory${path}`, {
      method,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: body && JSON.stringify(body),
    })

    const text = await res.text()
    const json = text ? JSON.parse(text) : null

    if (!res.ok) {
      throw new Error(json?.message || 'Request failed')
    }

    return json
  }

  // Load inventory and its change history.
  async function load() {
    try {
      const inventoryData = await call('')
      setData(inventoryData)

      const historyData = await call('/history')
      setHistory(historyData)
    } catch (e) {
      setError(e.message)
    }
  }

  useEffect(() => {
    load()
  }, [])

  // Common action runner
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
      await load()
      return false
    }
  }

  // Add a product
  async function addProduct(e) {
    e.preventDefault()

    const openingStock = Number(form.openingStock || 0)

    if (
      form.openingStock !== '' &&
      (!Number.isInteger(openingStock) || openingStock < 0)
    ) {
      setError('Opening stock must be a non-negative integer.')
      return
    }

    if (
      form.price === '' ||
      !Number.isFinite(Number(form.price)) ||
      Number(form.price) < 0
    ) {
      setError('Please enter a valid product price.')
      return
    }

    if (
      await run(
        () =>
          call('/products', 'POST', {
            ...form,
            openingStock,
          }),
        'Product added successfully',
      )
    ) {
      setForm(null)
    }
  }

  // Check whether stock changed
  const stockChanged = (p) =>
    stockEdits[p.id] !== undefined &&
    Number(stockEdits[p.id]) !== Number(p.stock)

  // Check whether price changed
  const priceChanged = (p) =>
    priceEdits[p.id] !== undefined &&
    Number(priceEdits[p.id]) !== Number(p.price)

  // Open change confirmation modal
  function openSaveModal(p) {
    if (saveLock.current) return

    setSelectedProduct(p)
    setComment('')
    setError('')
    setNotice('')
  }

  // Save stock and price with required comment
  async function confirmSave() {
    if (saveLock.current) return

    const reason = comment.trim()

    if (!reason) {
      setError('Please enter a reason before saving changes.')
      return
    }

    const p = selectedProduct
    if (!p) return

    const shouldUpdateStock = stockChanged(p)
    const shouldUpdatePrice = priceChanged(p)

    if (!shouldUpdateStock && !shouldUpdatePrice) {
      setSelectedProduct(null)
      setComment('')
      return
    }

    // Validate stock as integer before API request
    if (shouldUpdateStock) {
      const newStock = Number(stockEdits[p.id])

      if (
        stockEdits[p.id] === '' ||
        !Number.isInteger(newStock) ||
        newStock < 0
      ) {
        setError('Stock quantity must be a non-negative integer.')
        return
      }
    }

    // Validate price
    if (shouldUpdatePrice) {
      const newPrice = Number(priceEdits[p.id])

      if (
        priceEdits[p.id] === '' ||
        !Number.isFinite(newPrice) ||
        newPrice < 0
      ) {
        setError('Please enter a valid non-negative price.')
        return
      }
    }

    saveLock.current = true
    setIsSaving(true)
    setError('')

    try {
      const ok = await run(async () => {
        // Update stock
        if (shouldUpdateStock) {
          await call(`/stock/${p.id}`, 'PUT', {
            quantity: Number(stockEdits[p.id]),
            comment: reason,
          })
        }

        // Update price
        if (shouldUpdatePrice) {
          await call(`/products/${p.id}/price`, 'PUT', {
            price: Number(priceEdits[p.id]),
            comment: reason,
          })
        }
      }, `${p.name} updated successfully`)

      if (ok) {
        setStockEdits(({ [p.id]: _a, ...rest }) => rest)
        setPriceEdits(({ [p.id]: _b, ...rest }) => rest)
        setSelectedProduct(null)
        setComment('')
      }
    } finally {
      saveLock.current = false
      setIsSaving(false)
    }
  }

  // Close change modal
  function closeSaveModal() {
    if (saveLock.current) return

    setSelectedProduct(null)
    setComment('')
    setError('')
  }

  // Search products
  const shown = data.products.filter((p) =>
    `${p.name} ${p.brand} ${p.category}`
      .toLowerCase()
      .includes(query.toLowerCase()),
  )

  // Add product form input helper
  const field = (key, label, props = {}) => (
    <label className="block text-sm font-medium">
      {label}
      <input
        required={key !== 'openingStock'}
        className={`${input} mt-1`}
        value={form[key]}
        {...props}
        onChange={(e) =>
          setForm({ ...form, [key]: e.target.value })
        }
      />
    </label>
  )

  return (
    <div className="space-y-6">
      {/* Search and Add Product */}
      <div className="flex flex-wrap items-center gap-3">
        <label className="flex flex-1 items-center gap-2 rounded-2xl bg-white px-4 shadow-sm">
          <Search size={16} className="text-slate-400" />

          <input
            aria-label="Search products"
            placeholder="Search by product, brand or category"
            className="w-full py-3 outline-none"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>

        <button
          type="button"
          onClick={() => {
            setError('')
            setForm({ ...emptyForm })
          }}
          className="flex items-center gap-2 rounded-2xl bg-gradient-to-r from-blue-600 to-indigo-600 px-5 py-3 font-semibold text-white shadow-lg"
        >
          <Plus size={18} />
          Add product
        </button>
      </div>

      {/* Messages */}
      {error && (
        <p
          role="alert"
          className="rounded-2xl bg-red-50 p-3 text-sm text-red-700"
        >
          {error}
        </p>
      )}

      {notice && (
        <p
          role="status"
          className="rounded-2xl bg-emerald-50 p-3 text-sm text-emerald-700"
        >
          {notice}
        </p>
      )}

      {/* Inventory Table */}
      <div className="overflow-x-auto rounded-3xl bg-white p-2 shadow-lg">
        <table className="w-full text-left text-sm">
          <thead className="text-xs uppercase tracking-wide text-slate-500">
            <tr>
              <th className="p-3">Product</th>
              <th className="p-3">Brand</th>
              <th className="p-3">Category</th>
              <th className="p-3">Price (LKR)</th>
              <th className="p-3">Stock</th>
              <th className="p-3" />
            </tr>
          </thead>

          <tbody>
            {shown.map((p) => {
              const stock = Number(p.stock)

              return (
                <tr
                  key={p.id}
                  className="border-t border-slate-100"
                >
                  <td className="p-3 font-medium">{p.name}</td>
                  <td className="p-3">{p.brand}</td>
                  <td className="p-3">{p.category}</td>

                  {/* Price */}
                  <td className="p-3">
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      aria-label={`Price for ${p.name}`}
                      className="w-28 rounded-lg border border-slate-200 px-2 py-1.5"
                      value={
                        priceEdits[p.id] ??
                        Number(p.price).toFixed(2)
                      }
                      onChange={(e) =>
                        setPriceEdits({
                          ...priceEdits,
                          [p.id]: e.target.value,
                        })
                      }
                    />
                  </td>

                  {/* Stock - integer only */}
                  <td className="p-3">
                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        min="0"
                        step="1"
                        aria-label={`Stock for ${p.name}`}
                        className={`w-28 rounded-lg border px-2 py-1.5 ${
                          stock === 0
                            ? 'border-red-300 bg-red-50'
                            : stock < 10
                              ? 'border-amber-300 bg-amber-50'
                              : 'border-slate-200'
                        }`}
                        value={stockEdits[p.id] ?? stock}
                        onChange={(e) =>
                          setStockEdits({
                            ...stockEdits,
                            [p.id]: e.target.value,
                          })
                        }
                      />

                      <span className="text-slate-500">
                        {p.unit}
                      </span>
                    </div>
                  </td>

                  {/* Save Button */}
                  <td className="p-3 text-right">
                    {(stockChanged(p) || priceChanged(p)) && (
                      <button
                        type="button"
                        onClick={() => openSaveModal(p)}
                        disabled={isSaving}
                        className="rounded-lg bg-indigo-600 px-3 py-1.5 text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        Save
                      </button>
                    )}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>

        {!shown.length && (
          <p className="p-8 text-center text-slate-500">
            No products yet. Use Add product to create one.
          </p>
        )}

        <p className="px-3 pb-3 pt-1 text-xs text-slate-400">
          Price is shared by all warehouses. Stock is for this warehouse only.
        </p>
      </div>

      {/* Inventory Change History */}
      <div className="overflow-x-auto rounded-3xl bg-white p-5 shadow-lg">
        <div className="mb-4 flex items-center gap-3">
          <History size={22} className="text-indigo-600" />

          <div>
            <h2 className="text-xl font-bold text-slate-800">
              Inventory Change History
            </h2>

            <p className="text-sm text-slate-500">
              Recent stock and price changes with saved reasons.
            </p>
          </div>
        </div>

        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 text-xs uppercase text-slate-500">
            <tr>
              <th className="p-3">Date / Time</th>
              <th className="p-3">Product</th>
              <th className="p-3">Change</th>
              <th className="p-3">Old Value</th>
              <th className="p-3">New Value</th>
              <th className="p-3">Reason / Comment</th>
              <th className="p-3">Changed By</th>
            </tr>
          </thead>

          <tbody>
            {history.map((item) => (
              <tr
                key={item.id}
                className="border-t border-slate-100"
              >
                <td className="whitespace-nowrap p-3">
                  {item.changed_at
                    ? new Date(item.changed_at).toLocaleString()
                    : '-'}
                </td>

                <td className="p-3 font-medium">
                  {item.product_name}
                </td>

                <td className="p-3">
                  <span
                    className={`rounded-lg px-2 py-1 text-xs font-semibold ${
                      item.change_type === 'STOCK'
                        ? 'bg-blue-100 text-blue-700'
                        : 'bg-purple-100 text-purple-700'
                    }`}
                  >
                    {item.change_type}
                  </span>
                </td>

                <td className="p-3">
                  {item.old_value}
                </td>

                <td className="p-3 font-semibold">
                  {item.new_value}
                </td>

                <td className="min-w-48 p-3">
                  {item.comment || '-'}
                </td>

                <td className="p-3">
                  {item.changed_by || '-'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        {!history.length && (
          <p className="p-6 text-center text-slate-500">
            No inventory changes recorded yet.
          </p>
        )}

        <p className="mt-3 text-xs text-slate-400">
          Showing up to 200 recent changes for this warehouse.
        </p>
      </div>

      {/* Confirm Change Modal */}
      {selectedProduct && (
        <div className="fixed inset-0 z-30 grid place-items-center overflow-y-auto bg-slate-950/50 p-4 backdrop-blur-sm">
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Confirm inventory changes"
            className="w-full max-w-md space-y-4 rounded-3xl bg-white p-7 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-bold">
                Confirm Changes
              </h2>

              <button
                type="button"
                aria-label="Close"
                onClick={closeSaveModal}
                disabled={isSaving}
                className="disabled:cursor-not-allowed disabled:opacity-50"
              >
                <X size={20} />
              </button>
            </div>

            <p className="text-sm text-slate-600">
              Product: <strong>{selectedProduct.name}</strong>
            </p>

            {/* Show pending changes */}
            <div className="space-y-2 rounded-2xl bg-slate-50 p-4 text-sm">
              {stockChanged(selectedProduct) && (
                <div className="flex justify-between gap-3">
                  <span className="text-slate-500">
                    Stock
                  </span>

                  <span className="font-semibold">
                    {selectedProduct.stock} → {stockEdits[selectedProduct.id]} {selectedProduct.unit}
                  </span>
                </div>
              )}

              {priceChanged(selectedProduct) && (
                <div className="flex justify-between gap-3">
                  <span className="text-slate-500">
                    Price
                  </span>

                  <span className="font-semibold">
                    LKR {Number(selectedProduct.price).toFixed(2)} → LKR {Number(priceEdits[selectedProduct.id]).toFixed(2)}
                  </span>
                </div>
              )}
            </div>

            {/* Required Comment */}
            <label className="block text-sm font-medium">
              <span className="flex items-center gap-2">
                <MessageSquare size={16} />
                Reason / Comment <span className="text-red-500">*</span>
              </span>

              <textarea
                required
                rows={4}
                maxLength={500}
                placeholder="Enter the reason for changing stock or price..."
                className={`${input} mt-2 resize-none`}
                value={comment}
                disabled={isSaving}
                onChange={(e) => setComment(e.target.value)}
              />

              <span className="mt-1 block text-xs text-slate-400">
                A comment is required to save this change.
              </span>
            </label>

            {error && (
              <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700">
                {error}
              </p>
            )}

            {/* Actions */}
            <div className="flex gap-3">
              <button
                type="button"
                onClick={closeSaveModal}
                disabled={isSaving}
                className="flex-1 rounded-xl border border-slate-200 py-3 font-semibold text-slate-600 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Cancel
              </button>

              <button
                type="button"
                onClick={confirmSave}
                disabled={isSaving || !comment.trim()}
                className="flex-1 rounded-xl bg-indigo-600 py-3 font-semibold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isSaving ? 'Saving...' : 'Confirm & Save'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add Product Modal */}
      {form && (
        <div className="fixed inset-0 z-20 grid place-items-center overflow-y-auto bg-slate-950/50 p-4 backdrop-blur-sm">
          <form
            onSubmit={addProduct}
            role="dialog"
            aria-label="Add product"
            className="w-full max-w-md space-y-3 rounded-3xl bg-white p-7 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-bold">
                Add product
              </h2>

              <button
                type="button"
                aria-label="Close"
                onClick={() => setForm(null)}
              >
                <X size={20} />
              </button>
            </div>

            {field('name', 'Product name', { autoFocus: true })}
            {field('brand', 'Brand', { list: 'brands' })}
            {field('category', 'Category', { list: 'categories' })}

            <div className="grid grid-cols-2 gap-3">
              {field('unit', 'Unit (bag, pack...)')}

              {field('price', 'Price (LKR)', {
                type: 'number',
                min: '0',
                step: '0.01',
              })}
            </div>

            {field(
              'openingStock',
              'Opening stock in this warehouse (integer)',
              {
                type: 'number',
                min: '0',
                step: '1',
              },
            )}

            <datalist id="brands">
              {data.brands.map((b) => (
                <option key={b} value={b} />
              ))}
            </datalist>

            <datalist id="categories">
              {data.categories.map((c) => (
                <option key={c} value={c} />
              ))}
            </datalist>

            <button
              type="submit"
              className="w-full rounded-2xl bg-gradient-to-r from-blue-600 to-indigo-600 py-3 font-semibold text-white"
            >
              Save product
            </button>
          </form>
        </div>
      )}
    </div>
  )
}
