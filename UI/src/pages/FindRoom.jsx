import { useMemo, useState } from 'react'
import { api } from '../api.js'
import {
  MAX_MINUTES,
  SLOT_MINUTES,
  TIME_OPTIONS,
  formatDate,
  formatDuration,
  formatTime,
  toHHMM,
  toMinutes,
  todayISO,
} from '../time.js'
import SlotChip from '../components/SlotChip.jsx'

const sameDate = (a, b) => String(a).slice(0, 10) === String(b).slice(0, 10)

function defaultStart() {
  const now = new Date()
  const next = Math.ceil((now.getHours() * 60 + now.getMinutes()) / SLOT_MINUTES) * SLOT_MINUTES
  const start = TIME_OPTIONS.find((t) => t >= next && t <= TIME_OPTIONS.at(-1) - 60)
  return start ?? TIME_OPTIONS[0]
}

export default function FindRoom({ hold }) {
  const [form, setForm] = useState(() => {
    const start = defaultStart()
    return { date: todayISO(), start, end: start + 60, seats: '', whiteboard: false }
  })
  const [search, setSearch] = useState(null) // the criteria the results belong to
  const [results, setResults] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const length = form.end - form.start
  const formError =
    length <= 0
      ? 'End time must be after start time.'
      : length > MAX_MINUTES
        ? 'Reservations can be at most 2 hours.'
        : form.date < todayISO()
          ? 'Pick today or a future date.'
          : ''

  const update = (patch) => setForm((f) => ({ ...f, ...patch }))

  const changeStart = (start) => {
    // Keep the range valid: end stays after start and within 2 hours.
    let end = form.end
    if (end <= start || end - start > MAX_MINUTES) end = Math.min(start + 60, TIME_OPTIONS.at(-1))
    update({ start, end })
  }

  const runSearch = async (criteria) => {
    setLoading(true)
    setError('')
    try {
      const res = await api.checkRoomAvailability({
        date: criteria.date,
        startTime: toHHMM(criteria.start),
        endTime: toHHMM(criteria.end),
        seats: criteria.seats || undefined,
        whiteboard: criteria.whiteboard ? true : undefined,
      })
      setResults(res.data)
      setSearch(criteria)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  const submit = (e) => {
    e.preventDefault()
    if (!formError) runSearch(form)
  }

  // Group open slots by room, and lay out every 15-minute mark in the searched range.
  const rooms = useMemo(() => {
    if (!results || !search) return []
    const byRoom = new Map()
    const addRoom = (s) => {
      if (!byRoom.has(s.RoomID)) {
        byRoom.set(s.RoomID, {
          RoomID: s.RoomID,
          RoomNumber: s.RoomNumber,
          Floor: s.Floor,
          Seats: s.Seats,
          Whiteboard: s.Whiteboard,
          open: new Map(),
          held: new Map(),
        })
      }
      return byRoom.get(s.RoomID)
    }
    for (const s of results) addRoom(s).open.set(toMinutes(s.StartTime), s)
    // Slots this student holds no longer come back as "Available", so add them from the hold.
    for (const s of hold.heldSlots) {
      const t = toMinutes(s.StartTime)
      if (sameDate(s.AvailableDate, search.date) && t >= search.start && t < search.end) {
        addRoom(s).held.set(t, s)
      }
    }
    return [...byRoom.values()].sort((a, b) =>
      String(a.RoomNumber).localeCompare(String(b.RoomNumber), undefined, { numeric: true }),
    )
  }, [results, search, hold.heldSlots])

  const marks = search
    ? Array.from({ length: (search.end - search.start) / SLOT_MINUTES }, (_, i) => search.start + i * SLOT_MINUTES)
    : []

  const onChip = async (slot, isHeld) => {
    if (isHeld) return hold.release(slot)
    const taken = await hold.hold(slot)
    if (taken) runSearch(search) // someone else got it first: refresh
  }

  return (
    <section>
      <div className="page-head">
        <div>
          <h1>Find a room</h1>
          <p className="muted">Choose a time, then tap 15-minute slots to hold them for 10 minutes.</p>
        </div>
      </div>

      <form className="card search" onSubmit={submit}>
        <label className="field">
          <span>Date</span>
          <input type="date" min={todayISO()} required value={form.date} onChange={(e) => update({ date: e.target.value })} />
        </label>

        <label className="field">
          <span>From</span>
          <select value={form.start} onChange={(e) => changeStart(Number(e.target.value))}>
            {TIME_OPTIONS.slice(0, -1).map((t) => (
              <option key={t} value={t}>
                {formatTime(t)}
              </option>
            ))}
          </select>
        </label>

        <label className="field">
          <span>To</span>
          <select value={form.end} onChange={(e) => update({ end: Number(e.target.value) })}>
            {TIME_OPTIONS.filter((t) => t > form.start && t - form.start <= MAX_MINUTES).map((t) => (
              <option key={t} value={t}>
                {formatTime(t)} ({formatDuration(t - form.start)})
              </option>
            ))}
          </select>
        </label>

        <label className="field">
          <span>Students</span>
          <input
            type="number"
            inputMode="numeric"
            min="1"
            max="50"
            placeholder="Any"
            value={form.seats}
            onChange={(e) => update({ seats: e.target.value })}
          />
        </label>

        <label className="check">
          <input type="checkbox" checked={form.whiteboard} onChange={(e) => update({ whiteboard: e.target.checked })} />
          <span>Needs a whiteboard</span>
        </label>

        <button className="btn btn-primary search-btn" type="submit" disabled={loading || !!formError}>
          {loading ? 'Searching…' : 'Search'}
        </button>

        {formError && <p className="form-error search-error">{formError}</p>}
      </form>

      {error && (
        <div className="notice notice-error" role="alert">
          {error}
        </div>
      )}

      {search && !error && (
        <div className="results">
          <p className="muted results-summary">
            {formatDate(search.date)} · {formatTime(search.start)} – {formatTime(search.end)}
            {search.seats ? ` · ${search.seats}+ students` : ''}
            {search.whiteboard ? ' · whiteboard' : ''}
          </p>

          {rooms.length === 0 && (
            <p className="empty">No rooms are free for that time. Try another time, date or fewer students.</p>
          )}

          <div className="stagger">
            {rooms.map((room) => (
              <article key={room.RoomID} className="card room-result">
                <header className="room-result-head">
                  <h2>Room {room.RoomNumber}</h2>
                  <span className="muted small">
                    Floor {room.Floor} · {room.Seats} seats · {room.Whiteboard ? 'Whiteboard' : 'No whiteboard'}
                  </span>
                </header>
                <div className="slots">
                  {marks.map((t) => {
                    const heldSlot = room.held.get(t)
                    const openSlot = room.open.get(t)
                    const slot = heldSlot ?? openSlot
                    let state = 'taken'
                    let reason = 'Already booked'
                    if (heldSlot) {
                      state = 'held'
                      reason = 'Held for you. Tap to release.'
                    } else if (openSlot) {
                      reason = hold.blockReason(openSlot)
                      state = reason ? 'blocked' : 'open'
                    }
                    return (
                      <SlotChip
                        key={t}
                        label={formatTime(t)}
                        state={state}
                        title={reason ?? 'Tap to hold'}
                        busy={slot ? hold.pending.has(slot.RoomAvailabilityID) : false}
                        onClick={slot && state !== 'blocked' ? () => onChip(slot, !!heldSlot) : undefined}
                      />
                    )
                  })}
                </div>
              </article>
            ))}
          </div>
        </div>
      )}
    </section>
  )
}
