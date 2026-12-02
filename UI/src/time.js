// Business rules shared across the UI.
export const SLOT_MINUTES = 15
export const MAX_MINUTES = 120 // 2 hours
export const MAX_SLOTS = MAX_MINUTES / SLOT_MINUTES // 8
export const HOLD_MS = 10 * 60 * 1000 // slots are held for 10 minutes
export const OPEN_MIN = 8 * 60 // 8:00 AM
export const CLOSE_MIN = 20 * 60 // 8:00 PM

// "08:15" or "08:15:00" -> 495
export function toMinutes(time) {
  const [h, m] = String(time).split(':').map(Number)
  return h * 60 + m
}

// 495 -> "08:15"
export function toHHMM(minutes) {
  const h = String(Math.floor(minutes / 60)).padStart(2, '0')
  const m = String(minutes % 60).padStart(2, '0')
  return `${h}:${m}`
}

// 495 -> "8:15 AM"
export function formatTime(minutes) {
  const h = Math.floor(minutes / 60)
  const m = String(minutes % 60).padStart(2, '0')
  const suffix = h >= 12 ? 'PM' : 'AM'
  return `${h % 12 || 12}:${m} ${suffix}`
}

// Every 15-minute mark from 8:00 AM to 8:00 PM, in minutes.
export const TIME_OPTIONS = Array.from(
  { length: (CLOSE_MIN - OPEN_MIN) / SLOT_MINUTES + 1 },
  (_, i) => OPEN_MIN + i * SLOT_MINUTES,
)

// Local calendar date as "YYYY-MM-DD".
export function todayISO() {
  const d = new Date()
  const mm = String(d.getMonth() + 1).padStart(2, '0')
  const dd = String(d.getDate()).padStart(2, '0')
  return `${d.getFullYear()}-${mm}-${dd}`
}

// "2026-12-02" -> "Wed, Dec 2"
export function formatDate(iso) {
  const [y, m, d] = String(iso).slice(0, 10).split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  })
}

// "2026-12-02T12:30:00" -> "Dec 2, 12:30 PM"
export function formatDateTime(value) {
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return String(value)
  return d.toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })
}

// 75 -> "1 h 15 min"
export function formatDuration(minutes) {
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  if (!h) return `${m} min`
  if (!m) return `${h} h`
  return `${h} h ${m} min`
}

// 125000 -> "2:05"
export function formatCountdown(ms) {
  const total = Math.max(0, Math.ceil(ms / 1000))
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`
}

// Merge 15-minute slots into readable ranges per room and date.
// slots: [{ RoomNumber, Floor, AvailableDate, StartTime, EndTime }]
export function groupIntoRanges(slots) {
  const sorted = [...slots].sort(
    (a, b) =>
      String(a.AvailableDate).localeCompare(String(b.AvailableDate)) ||
      String(a.RoomNumber).localeCompare(String(b.RoomNumber), undefined, { numeric: true }) ||
      toMinutes(a.StartTime) - toMinutes(b.StartTime),
  )
  const ranges = []
  for (const slot of sorted) {
    const start = toMinutes(slot.StartTime)
    const end = toMinutes(slot.EndTime)
    const date = String(slot.AvailableDate).slice(0, 10)
    const last = ranges.at(-1)
    if (last && last.date === date && last.roomNumber === slot.RoomNumber && last.end === start) {
      last.end = end
    } else {
      ranges.push({ date, roomNumber: slot.RoomNumber, floor: slot.Floor, start, end })
    }
  }
  return ranges
}
