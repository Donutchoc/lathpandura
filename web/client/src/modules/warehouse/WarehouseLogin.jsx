import { useState } from 'react'

const input = 'w-full rounded-2xl border border-slate-200 px-4 py-3'

export default function WarehouseLogin({ warehouse, onBack, onLogin }) {
  const [reset, setReset] = useState(false)
  const [password, setPassword] = useState('')
  const [adminKey, setAdminKey] = useState('')
  const [message, setMessage] = useState('')
  const url = `/api/warehouses/${warehouse.id}`

  async function call(path, options) {
    const res = await fetch(url + path, options)
    const text = await res.text()
    const data = text ? JSON.parse(text) : null
    if (!res.ok) throw new Error(data?.message || 'Request failed')
    return data
  }

  async function submit(e) {
    e.preventDefault()
    setMessage('')
    const headers = { 'Content-Type': 'application/json' }
    try {
      if (reset) {
        await call('/password', { method: 'PUT', headers, body: JSON.stringify({ adminKey, password }) })
        setReset(false)
        setPassword('')
        setAdminKey('')
        setMessage('Password saved. You can log in now.')
      } else {
        const { token } = await call('/login', { method: 'POST', headers, body: JSON.stringify({ password }) })
        onLogin(token)
      }
    } catch (err) {
      setMessage(err.message)
    }
  }

  return (
    <div className="grid min-h-screen place-items-center bg-gradient-to-br from-blue-600 to-indigo-800 p-6 text-left">
      <div className="w-full max-w-md rounded-3xl bg-white p-8 text-slate-800 shadow-2xl">
        <h1 className="text-2xl font-bold">{warehouse.name}</h1>
        <form onSubmit={submit} className="mt-5 space-y-4">
          {reset && (
            <input required type="password" placeholder="Admin key" className={input}
              value={adminKey} onChange={(e) => setAdminKey(e.target.value)} />
          )}
          <input required type="password" minLength={reset ? 8 : undefined} className={input}
            placeholder={reset ? 'New password' : 'Password'}
            value={password} onChange={(e) => setPassword(e.target.value)} />
          <button className="w-full rounded-2xl bg-indigo-600 py-3 font-semibold text-white">
            {reset ? 'Save password' : 'Log in'}
          </button>
          <button type="button" className="text-sm text-indigo-700"
            onClick={() => { setReset(!reset); setMessage('') }}>
            {reset ? 'Back to login' : 'Set or forgot password?'}
          </button>
        </form>
        {message && <p role="status" className="mt-4 text-sm text-slate-600">{message}</p>}
        <button onClick={onBack} className="mt-5 text-sm text-slate-500">← All warehouses</button>
      </div>
    </div>
  )
}