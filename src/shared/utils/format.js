/** Display helpers. The business works in Sri Lanka time and LKR. */
const TIME_ZONE = 'Asia/Colombo'

const moneyFormat = new Intl.NumberFormat('en-LK', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const numberFormat = new Intl.NumberFormat('en-LK')
const compactFormat = new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 })
const dateFormat = (timeZone) => new Intl.DateTimeFormat('en-GB', { day: '2-digit', month: 'short', year: 'numeric', timeZone })
const localDate = dateFormat(TIME_ZONE)
const plainDate = dateFormat('UTC')
const timeFormat = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', hour12: true, timeZone: TIME_ZONE })
const isoDayFormat = new Intl.DateTimeFormat('en-CA', { year: 'numeric', month: '2-digit', day: '2-digit', timeZone: TIME_ZONE })

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/

/** A real Date, or null when the value is missing or not a date. */
function toDate(value) {
  if (!value) return null
  const date = new Date(DATE_ONLY.test(value) ? `${value}T00:00:00Z` : value)
  return Number.isNaN(date.getTime()) ? null : date
}

/** 20660.03 -> "20,660.03" */
export const formatMoney = (value) => (value == null || value === '' ? '-' : moneyFormat.format(Number(value)))
/** 20660.03 -> "LKR 20,660.03" */
export const formatLkr = (value) => (value == null || value === '' ? '-' : `LKR ${moneyFormat.format(Number(value))}`)
export const formatNumber = (value) => (value == null || value === '' ? '-' : numberFormat.format(Number(value)))
/** 20660 -> "20.7K" */
export const formatCompact = (value) => compactFormat.format(Number(value))
/** "5.00" -> "5%" */
export const formatPercent = (value) => `${Number(value)}%`

/** Accepts a timestamp or a plain "YYYY-MM-DD" date. */
export function formatDate(value) {
  const date = toDate(value)
  if (!date) return '-'
  return (DATE_ONLY.test(value) ? plainDate : localDate).format(date)
}

export function formatDateTime(value) {
  const date = toDate(value)
  if (!date) return '-'
  return `${localDate.format(date)}, ${timeFormat.format(date)}`
}

/** Today's date in Sri Lanka as "YYYY-MM-DD". */
export const todayIso = () => isoDayFormat.format(new Date())

/** Adds days to a "YYYY-MM-DD" date. */
export function addDays(isoDate, days) {
  const date = new Date(`${isoDate}T00:00:00Z`)
  date.setUTCDate(date.getUTCDate() + days)
  return date.toISOString().slice(0, 10)
}

export const startOfMonth = (isoDate) => `${isoDate.slice(0, 8)}01`

/** "order.confirm" -> "Order confirm", "sales_order" -> "Sales order" */
export function humanize(text) {
  if (!text) return ''
  const spaced = String(text).replace(/[._]/g, ' ')
  return spaced.charAt(0).toUpperCase() + spaced.slice(1)
}
