
import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import logo from '../../assets/logo.png'

/* ================= Icons ================= */
const MailIcon = () => (
  <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
    <rect x="3" y="5" width="18" height="14" rx="2" />
    <path strokeLinecap="round" strokeLinejoin="round" d="M3 7l9 6 9-6" />
  </svg>
)

const LockIcon = () => (
  <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
    <path d="M12 2a5 5 0 00-5 5v3H6a2 2 0 00-2 2v8a2 2 0 002 2h12a2 2 0 002-2v-8a2 2 0 00-2-2h-1V7a5 5 0 00-5-5zm-3 8V7a3 3 0 016 0v3H9z" />
  </svg>
)

const EyeIcon = ({ off }) => (
  <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" />
    <circle cx="12" cy="12" r="3" />
    {off && <path strokeLinecap="round" d="M4 4l16 16" />}
  </svg>
)

const LeafIcon = ({ className = '' }) => (
  <svg className={className} viewBox="0 0 24 24" fill="currentColor">
    <path d="M20 3C10 3 4 8 4 15c0 1.5.4 2.8 1 4 .8-3 2.6-5.6 5.5-7.5-2 2.2-3.5 4.8-4.2 8.1.8.3 1.7.4 2.7.4 7 0 11-6 11-14.5V3z" />
  </svg>
)

const iconProps = {
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.5,
  viewBox: '0 0 24 24',
  className: 'w-8 h-8'
}

const UsersIcon = () => (
  <svg {...iconProps}>
    <circle cx="12" cy="7" r="3" />
    <path strokeLinecap="round" d="M6 20v-1a6 6 0 0112 0v1" />
    <circle cx="5" cy="10" r="2" />
    <circle cx="19" cy="10" r="2" />
  </svg>
)

const TruckIcon = () => (
  <svg {...iconProps}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M2 6h11v10H2zM13 9h4l4 4v3h-8" />
    <circle cx="7" cy="18" r="1.8" />
    <circle cx="17" cy="18" r="1.8" />
  </svg>
)

const BoxIcon = () => (
  <svg {...iconProps}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M12 3l9 4.5v9L12 21l-9-4.5v-9L12 3zM3 7.5l9 4.5 9-4.5M12 12v9" />
  </svg>
)

const features = [
  { label: 'Debtor\nManagement', icon: <UsersIcon /> },
  { label: 'Fleet\nManagement', icon: <TruckIcon /> },
  { label: 'Inventory\nManagement', icon: <BoxIcon /> },
]

/* ================= Background illustration ================= */
function Truck({ x, y, s = 1 }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <ellipse cx="165" cy="150" rx="190" ry="14" fill="#000" opacity="0.25" />
      <rect x="95" y="8" width="235" height="112" rx="6" fill="#3f5b86" />
      <rect x="95" y="8" width="235" height="14" rx="4" fill="#557aa8" />

      {[130, 170, 210, 250, 290].map((lx) => (
        <line key={lx} x1={lx} y1="22" x2={lx} y2="118" stroke="#2e4668" strokeWidth="2" />
      ))}

      <path d="M0 120 V52 Q0 40 12 38 L70 30 Q92 30 92 52 V120 Z" fill="#f4f6f7" />
      <path d="M10 50 L62 44 Q80 44 80 58 V80 H10 Z" fill="#7fa8c4" />
      <rect x="0" y="100" width="94" height="22" fill="#e1e5e7" />
      <rect x="4" y="106" width="16" height="8" rx="2" fill="#ffe9a3" />
      <rect x="0" y="120" width="330" height="12" fill="#2a2a2a" />

      {[48, 225, 280].map((cx) => (
        <g key={cx}>
          <circle cx={cx} cy="134" r="22" fill="#171717" />
          <circle cx={cx} cy="134" r="10" fill="#b8bcbf" />
        </g>
      ))}
    </g>
  )
}

function Scene() {
  const bags = []

  for (let r = 0; r < 6; r++) {
    for (let c = 0; c < 14; c++) {
      bags.push(
        <rect
          key={`${r}-${c}`}
          x={690 + c * 24 + (r % 2) * 10}
          y={540 + r * 17 - c * 4}
          width="22"
          height="15"
          rx="3"
          fill={(r + c) % 3 === 0 ? '#e6cfa6' : '#d8bb8a'}
          stroke="#b89968"
          strokeWidth="1"
        />
      )
    }
  }

  return (
    <svg
      className="absolute inset-0 w-full h-full"
      viewBox="0 0 1000 900"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#4f9be0" />
          <stop offset="0.45" stopColor="#bfdff2" />
          <stop offset="0.7" stopColor="#f8e6c4" />
        </linearGradient>

        <radialGradient id="sun" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#fff3c4" stopOpacity="1" />
          <stop offset="0.4" stopColor="#ffb54a" stopOpacity="0.7" />
          <stop offset="1" stopColor="#ff9a2e" stopOpacity="0" />
        </radialGradient>

        <linearGradient id="ground" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#8a8d90" />
          <stop offset="1" stopColor="#2c3e63" />
        </linearGradient>

        <linearGradient id="fade" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#0a2a66" stopOpacity="0" />
          <stop offset="0.55" stopColor="#0a2a66" stopOpacity="0.85" />
          <stop offset="1" stopColor="#061a45" stopOpacity="1" />
        </linearGradient>

        <linearGradient id="wave" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#7cb9f0" />
          <stop offset="0.5" stopColor="#c9e4ff" />
          <stop offset="1" stopColor="#ffffff" />
        </linearGradient>

        <pattern id="dots" width="7" height="7" patternUnits="userSpaceOnUse">
          <circle cx="3.5" cy="3.5" r="1.5" fill="#fff" opacity="0.9" />
        </pattern>
      </defs>

      <rect width="1000" height="900" fill="url(#sky)" />
      <circle cx="170" cy="540" r="260" fill="url(#sun)" />

      <g fill="#fff" opacity="0.65">
        <ellipse cx="60" cy="90" rx="110" ry="22" />
        <ellipse cx="140" cy="115" rx="90" ry="18" />
        <ellipse cx="380" cy="300" rx="130" ry="16" opacity="0.6" />
      </g>

      <g>
        <rect x="55" y="520" width="10" height="100" fill="#2a2418" />
        <circle cx="60" cy="500" r="55" fill="#2f6b34" />
        <circle cx="25" cy="530" r="40" fill="#24562a" />
        <circle cx="105" cy="535" r="38" fill="#3a7a3a" />
        <circle cx="230" cy="580" r="34" fill="#24562a" />
        <circle cx="280" cy="590" r="28" fill="#2f6b34" />
      </g>

      {/* warehouse */}
      <polygon points="330,520 1000,370 1000,425 330,578" fill="#1f5aa8" />
      <polygon points="330,578 1000,425 1000,430 330,584" fill="#bcd4ef" opacity="0.6" />
      <polygon points="330,584 1000,430 1000,650 330,660" fill="#2e3038" />

      {[500, 640, 790, 940].map((px, i) => (
        <rect key={px} x={px} y={470 - i * 28} width="14" height={190 - i * 4} fill="#8f929a" />
      ))}

      <g fill="#ffeab0" opacity="0.7">
        {[420, 560, 700, 860].map((lx, i) => (
          <rect key={lx} x={lx} y={560 - i * 32} width="34" height="4" rx="2" />
        ))}
      </g>

      {bags}

      <rect y="640" width="1000" height="260" fill="url(#ground)" />

      <Truck x={110} y={555} s={0.62} />
      <Truck x={300} y={520} s={1.05} />

      <rect y="560" width="1000" height="340" fill="url(#fade)" />

      <path d="M0 850 C220 800 560 880 1000 790 L1000 815 C560 905 220 830 0 885 Z" fill="url(#wave)" />

      {/* Sri Lanka dotted map */}
      <g transform="translate(570 40) scale(1.25)">
        <path
          d="M45 0 L60 10 L70 30 L68 50 L80 75 L85 100 L75 130 L60 150 L45 165 L30 150 L22 120 L25 90 L20 60 L30 35 L35 15 Z"
          fill="url(#dots)"
        />
      </g>

      <g fill="none" stroke="#fff" strokeOpacity="0.55" strokeWidth="1.5">
        <path d="M650 150 Q700 85 735 100" />
        <path d="M670 215 Q760 160 805 190" />
        <path d="M640 270 Q760 250 830 290" />
      </g>

      {[
        { cx: 770, cy: 100, icon: 'users' },
        { cx: 843, cy: 196, icon: 'truck' },
        { cx: 868, cy: 295, icon: 'box' },
      ].map((n) => (
        <g key={n.icon} transform={`translate(${n.cx} ${n.cy})`}>
          <circle r="36" fill="#ffffff" fillOpacity="0.15" stroke="#fff" strokeWidth="2" />

          <g
            transform="translate(-14 -14) scale(1.17)"
            fill="none"
            stroke="#fff"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            {n.icon === 'users' && (
              <>
                <circle cx="12" cy="7" r="3" />
                <path d="M6 20v-1a6 6 0 0112 0v1" />
                <circle cx="5" cy="10" r="2" />
                <circle cx="19" cy="10" r="2" />
              </>
            )}

            {n.icon === 'truck' && (
              <>
                <path d="M2 6h11v10H2zM13 9h4l4 4v3h-8" />
                <circle cx="7" cy="18" r="1.8" />
                <circle cx="17" cy="18" r="1.8" />
              </>
            )}

            {n.icon === 'box' && (
              <path d="M12 3l9 4.5v9L12 21l-9-4.5v-9L12 3zM3 7.5l9 4.5 9-4.5M12 12v9" />
            )}
          </g>
        </g>
      ))}
    </svg>
  )
}

/* ================= Page ================= */
export default function Login() {
  const navigate = useNavigate()

  const [form, setForm] = useState({
    email: '',
    password: ''
  })

  const [remember, setRemember] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    try {
      const saved = localStorage.getItem('idms_remember')

      if (saved) {
        setForm((f) => ({ ...f, email: saved }))
        setRemember(true)
      }
    } catch {
      /* ignore */
    }
  }, [])

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value })
    setError('')
  }

  /* ================= Login ================= */
  const handleSubmit = async (e) => {
    e.preventDefault()

    if (!form.email || !form.password) {
      setError('Please enter your email and password.')
      return
    }

    setError('')
    setLoading(true)

    try {
      const response = await fetch('http://localhost:3000/auth/login', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          email: form.email.trim(),
          password: form.password,
        }),
      })

      const data = await response.json().catch(() => ({}))

      if (!response.ok) {
        const message = Array.isArray(data.message)
          ? data.message.join(', ')
          : data.message

        throw new Error(message || 'Login failed. Please try again.')
      }

      if (!data.access_token || !data.user) {
        throw new Error('The server returned an invalid login response.')
      }

      const userRoles = Array.isArray(data.user.roles)
        ? data.user.roles
        : []

      if (userRoles.length === 0) {
        throw new Error('No role is assigned to this account.')
      }

      // Save authenticated session
      sessionStorage.setItem('idms_access_token', data.access_token)
      sessionStorage.setItem('idms_user', JSON.stringify(data.user))

      // Remember email
      try {
        if (remember) {
          localStorage.setItem('idms_remember', form.email.trim())
        } else {
          localStorage.removeItem('idms_remember')
        }
      } catch {
        // Ignore browser storage restrictions.
      }

      // Admin dashboard
      if (userRoles.includes('ADMIN')) {
        navigate('/admin/dashboard', { replace: true })
        return
      }

      // Other module dashboards are not connected yet.
      sessionStorage.removeItem('idms_access_token')
      sessionStorage.removeItem('idms_user')

      throw new Error(
        `Your ${userRoles.join(', ')} account is valid, but its workspace is not connected yet.`
      )

    } catch (err) {
      setError(err.message || 'Unable to sign in. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="relative min-h-[100dvh] overflow-hidden bg-gradient-to-br from-[#04143a] via-[#0a2e78] to-[#2563c9]">

      {/* ===== Scene ===== */}
      <div className="absolute inset-y-0 left-0 w-full lg:w-[64%] overflow-hidden lg:[clip-path:polygon(0_0,100%_0,87%_100%,0_100%)]">
        <Scene />

        <div className="lg:hidden absolute inset-0 bg-gradient-to-b from-[#04143a]/80 via-[#0a2e78]/80 to-[#04143a]/95" />

        <div className="relative z-10 hidden lg:flex h-full flex-col justify-between p-8 xl:p-12 lg:pr-28 xl:pr-40">
          <div>
            <div className="flex items-center gap-4">
              <div className="w-16 h-16 rounded-full bg-white shadow-lg overflow-hidden flex items-center justify-center">
                <img src={logo} alt="Lathpandura Agribiz logo" className="w-14 h-14 object-contain" />
              </div>

              <div className="flex items-stretch gap-3">
                <div className="w-1 rounded-full bg-[#2563c9]" />

                <p className="font-display text-2xl xl:text-3xl font-bold leading-tight text-[#0a3a8c]">
                  Lathpandura
                  <br />
                  Agribiz Pvt Ltd
                </p>
              </div>
            </div>

            <h1 className="font-display mt-10 xl:mt-12 text-4xl xl:text-5xl font-bold leading-[1.1] text-[#0a3a8c]">
              Integrated Business
              <br />
              Management
            </h1>

            <p className="mt-4 text-xl xl:text-2xl text-slate-800">
              Debtor • Fleet • Inventory
            </p>

            <div className="mt-4 h-1 w-24 rounded-full bg-[#2563c9]" />
          </div>

          <div className="flex items-center gap-4 xl:gap-6 text-white pb-6">
            {features.map((f, i) => (
              <div key={f.label} className="flex items-center gap-4 xl:gap-6">
                <div className="flex items-center gap-2 xl:gap-3 text-[#9fd0ff]">
                  {f.icon}

                  <span className="text-xs xl:text-sm font-medium text-white whitespace-pre-line leading-snug">
                    {f.label}
                  </span>
                </div>

                {i < features.length - 1 && (
                  <div className="h-10 w-px bg-white/30" />
                )}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* decorative leaves */}
      <LeafIcon className="absolute -top-3 right-8 w-28 h-28 text-white/15 rotate-12 hidden lg:block" />
      <LeafIcon className="absolute top-10 right-28 w-16 h-16 text-white/10 -rotate-12 hidden lg:block" />

      {/* ===== Content ===== */}
      <div className="relative z-10 min-h-[100dvh] flex items-center justify-center px-4 sm:px-6 py-8 lg:px-0 lg:justify-start">

        <div className="w-full flex justify-center lg:ml-[60%] lg:w-[40%] lg:px-6">
          <div className="w-full max-w-md lg:max-w-[440px]">

            {/* mobile branding */}
            <div className="lg:hidden text-center mb-6 text-white">
              <div className="mx-auto w-20 h-20 rounded-full bg-white shadow-xl overflow-hidden flex items-center justify-center">
                <img src={logo} alt="Logo" className="w-16 h-16 object-contain" />
              </div>

              <p className="font-display text-xl sm:text-2xl font-bold mt-3">
                Lathpandura Agribiz Pvt Ltd
              </p>

              <p className="text-sm text-blue-100 mt-1">
                Debtor • Fleet • Inventory
              </p>
            </div>

            <div className="bg-white rounded-3xl shadow-2xl shadow-black/30 p-6 sm:p-8 xl:p-10">

              <div className="text-center">
                <h2 className="font-display text-3xl sm:text-4xl font-bold text-[#0a3a8c]">
                  Welcome Back
                </h2>

                <p className="mt-2 sm:mt-3 text-sm sm:text-base text-slate-600">
                  Sign in to access your workspace
                </p>

                <div className="mt-4 sm:mt-5 flex items-center gap-3">
                  <div className="h-px flex-1 bg-[#2563c9]/40" />
                  <LeafIcon className="w-5 h-5 text-[#2563c9]" />
                  <div className="h-px flex-1 bg-[#2563c9]/40" />
                </div>
              </div>

              <form onSubmit={handleSubmit} className="mt-6 sm:mt-8 space-y-4 sm:space-y-5">

                {error && (
                  <div className="flex items-center gap-2 bg-red-50 border border-red-200 text-red-600 text-sm rounded-xl px-4 py-2.5">
                    <svg className="w-4 h-4 shrink-0" fill="currentColor" viewBox="0 0 20 20">
                      <path fillRule="evenodd" d="M18 10A8 8 0 11 2 10a8 8 0 0116 0zm-8-4a1 1 0 00-1 1v3a1 1 0 002 0V7a1 1 0 00-1-1zm0 8a1 1 0 100-2 1 1 0 000 2z" clipRule="evenodd" />
                    </svg>

                    {error}
                  </div>
                )}

                <div className="relative">
                  <span className="absolute left-4 top-1/2 -translate-y-1/2 text-[#0a3a8c]">
                    <MailIcon />
                  </span>

                  <input
                    type="email"
                    name="email"
                    value={form.email}
                    onChange={handleChange}
                    placeholder="Email Address"
                    autoComplete="email"
                    required
                    className="w-full pl-12 pr-4 py-3 sm:py-3.5 text-base bg-slate-50 border border-slate-200 rounded-2xl text-slate-900 placeholder:text-slate-500 focus:outline-none focus:bg-white focus:ring-2 focus:ring-[#2563c9] focus:border-transparent transition"
                  />
                </div>

                <div className="relative">
                  <span className="absolute left-4 top-1/2 -translate-y-1/2 text-[#0a3a8c]">
                    <LockIcon />
                  </span>

                  <input
                    type={showPassword ? 'text' : 'password'}
                    name="password"
                    value={form.password}
                    onChange={handleChange}
                    placeholder="Password"
                    autoComplete="current-password"
                    required
                    className="w-full pl-12 pr-12 py-3 sm:py-3.5 text-base bg-slate-50 border border-slate-200 rounded-2xl text-slate-900 placeholder:text-slate-500 focus:outline-none focus:bg-white focus:ring-2 focus:ring-[#2563c9] focus:border-transparent transition"
                  />

                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-600 hover:text-[#0a3a8c]"
                  >
                    <EyeIcon off={!showPassword} />
                  </button>
                </div>

                <div className="flex items-center justify-between gap-2 text-sm">
                  <label className="flex items-center gap-2 text-slate-800 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={remember}
                      onChange={(e) => setRemember(e.target.checked)}
                      className="w-4 h-4 rounded border-slate-400 accent-[#0a3a8c]"
                    />
                    Remember Me
                  </label>

                  <button
                    type="button"
                    onClick={() => alert('Please contact your system administrator to reset your password.')}
                    className="font-medium text-[#0a3a8c] underline underline-offset-2 hover:text-[#2563c9]"
                  >
                    Forgot Password?
                  </button>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full flex items-center justify-center gap-3 bg-[#0a3a8c] hover:bg-[#082e70] disabled:opacity-60 text-white text-base sm:text-lg font-semibold py-3 sm:py-3.5 rounded-2xl shadow-lg shadow-blue-900/30 transition"
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M10 17l5-5-5-5M15 12H3M14 4h5a2 2 0 012 2v12a2 2 0 01-2 2h-5" />
                  </svg>

                  {loading ? 'Signing in...' : 'Sign In'}
                </button>
              </form>

              <div className="mt-6 sm:mt-7 flex items-center gap-3 text-xs sm:text-sm text-slate-600">
                <div className="h-px flex-1 bg-slate-300" />
                <span>Authorized personnel only</span>
                <div className="h-px flex-1 bg-slate-300" />
              </div>
            </div>

            <p className="text-center text-xs text-blue-100/80 mt-5">
              © 2026 Lathpandura Agribiz Pvt Ltd. All rights reserved.
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
