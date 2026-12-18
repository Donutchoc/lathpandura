import { useEffect, useState } from 'react'
import { Boxes, TriangleAlert } from 'lucide-react'

export default function DashboardPage({ url, token }) {
  const [rows, setRows] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    fetch(`${url}/dashboard`, { headers: { Authorization: `Bearer ${token}` } })
      .then(async (res) => {
        const data = await res.json().catch(() => null)
        if (!res.ok) throw new Error(data?.message || 'Unable to load stock')
        return data
      })
      .then(setRows)
      .catch((e) => setError(e.message))
  }, [url, token])

  if (error) return <p role="alert" className="rounded-2xl bg-red-50 p-4 text-red-700">{error}</p>
  if (!rows) return <p className="p-4 text-slate-500">Loading...</p>

  const empty = rows.filter((r) => Number(r.quantity) === 0).length

  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="flex items-center justify-between rounded-3xl bg-white p-6 shadow-lg">
          <div><p className="text-sm text-slate-500">Products in stock</p><p className="text-4xl font-bold">{rows.length}</p></div>
          <span className="rounded-2xl bg-indigo-100 p-4 text-indigo-600"><Boxes size={26} /></span>
        </div>
        <div className="flex items-center justify-between rounded-3xl bg-white p-6 shadow-lg">
          <div><p className="text-sm text-slate-500">Out of stock</p><p className="text-4xl font-bold">{empty}</p></div>
          <span className="rounded-2xl bg-amber-100 p-4 text-amber-600"><TriangleAlert size={26} /></span>
        </div>
      </div>

      <div className="rounded-3xl bg-white p-6 shadow-lg">
        <h2 className="mb-3 font-bold">Lowest stock first</h2>
        {!rows.length && <p className="text-slate-500">No stock recorded yet</p>}
        <ul className="divide-y divide-slate-100">
          {rows.map((r) => (
            <li key={r.product} className="flex justify-between py-2">
              <span>{r.product}</span>
              <b className={Number(r.quantity) === 0 ? 'text-red-600' : ''}>{Number(r.quantity)}</b>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}