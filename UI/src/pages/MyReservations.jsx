import { useCallback, useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'
import { api } from '../api.js'
import { formatDate, formatDateTime, formatDuration, formatTime, groupIntoRanges } from '../time.js'

const STATUS = {
  Pending: { label: 'On hold', tone: 'amber' },
  Reserved: { label: 'Reserved', tone: 'blue' },
  CheckedIn: { label: 'Checked in', tone: 'green' },
  CheckedOut: { label: 'Checked out', tone: 'gray' },
  Cancelled: { label: 'Cancelled', tone: 'gray' },
}

export default function MyReservations({ user, version }) {
  const [items, setItems] = useState(null)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    try {
      const res = await api.getUserReservations(user.AppUserID)
      setItems([...res.data].sort((a, b) => b.ReservationID - a.ReservationID))
      setError('')
    } catch (err) {
      setError(err.message)
    }
  }, [user.AppUserID])

  useEffect(() => {
    load()
  }, [load, version])

  const upcoming = items?.filter((r) => ['Pending', 'Reserved', 'CheckedIn'].includes(r.ReservationStatus)) ?? []
  const past = items?.filter((r) => !['Pending', 'Reserved', 'CheckedIn'].includes(r.ReservationStatus)) ?? []

  return (
    <section>
      <div className="page-head">
        <div>
          <h1>My reservations</h1>
          <p className="muted">Check in when you arrive and check out when you leave.</p>
        </div>
      </div>

      {error && (
        <div className="notice notice-error" role="alert">
          {error}{' '}
          <button className="link" onClick={load}>
            Try again
          </button>
        </div>
      )}

      {!items && !error && (
        <div className="list">
          {[0, 1, 2].map((i) => (
            <div key={i} className="card res-card skeleton" />
          ))}
        </div>
      )}

      {items && items.length === 0 && <p className="empty">You don’t have any reservations yet.</p>}

      {upcoming.length > 0 && (
        <>
          <h2 className="section-title">Active</h2>
          <div className="list stagger">
            {upcoming.map((r) => (
              <ReservationCard key={r.ReservationID} reservation={r} onChanged={load} />
            ))}
          </div>
        </>
      )}

      {past.length > 0 && (
        <>
          <h2 className="section-title">Past and cancelled</h2>
          <div className="list">
            {past.map((r) => (
              <ReservationCard key={r.ReservationID} reservation={r} onChanged={load} />
            ))}
          </div>
        </>
      )}
    </section>
  )
}

function ReservationCard({ reservation, onChanged }) {
  const id = reservation.ReservationID
  const status = STATUS[reservation.ReservationStatus] ?? { label: reservation.ReservationStatus, tone: 'gray' }
  const [open, setOpen] = useState(false)
  const [details, setDetails] = useState(null)
  const [detailsError, setDetailsError] = useState('')
  const [working, setWorking] = useState(null)
  const [confirmingCancel, setConfirmingCancel] = useState(false)
  const cancelTimer = useRef(null)

  useEffect(() => () => clearTimeout(cancelTimer.current), [])

  const loadDetails = useCallback(async () => {
    try {
      const res = await api.getReservationDetails(id)
      setDetails(res.data)
      setDetailsError('')
    } catch (err) {
      setDetailsError(err.message)
    }
  }, [id])

  const toggle = () => {
    const next = !open
    setOpen(next)
    if (next && !details) loadDetails()
  }

  const run = async (action, fn, success) => {
    setWorking(action)
    try {
      const res = await fn(id)
      toast.success(success ?? res.status_message)
      await onChanged()
    } catch (err) {
      toast.error(err.message)
    } finally {
      setWorking(null)
    }
  }

  // Cancelling is destructive: first tap arms it, second tap within 3 s cancels.
  const onCancel = () => {
    if (!confirmingCancel) {
      setConfirmingCancel(true)
      cancelTimer.current = setTimeout(() => setConfirmingCancel(false), 3000)
      return
    }
    clearTimeout(cancelTimer.current)
    setConfirmingCancel(false)
    run('cancel', api.cancelReservation, 'Reservation cancelled')
  }

  const s = reservation.ReservationStatus
  const canCheckIn = s === 'Reserved'
  const canCheckOut = s === 'CheckedIn'
  const canCancel = s === 'Reserved' || s === 'Pending'
  const ranges = details ? groupIntoRanges(details) : []

  return (
    <article className="card res-card" data-open={open}>
      <button className="res-summary" onClick={toggle} aria-expanded={open}>
        <div className="res-main">
          <span className="res-id">Reservation #{id}</span>
          <span className="muted small">
            Made {formatDateTime(reservation.ReservationDateTime)}
            {reservation.TotalTimeReserved ? ` · ${formatDuration(reservation.TotalTimeReserved)}` : ''}
          </span>
        </div>
        <span className={`badge badge-${status.tone}`}>{status.label}</span>
        <svg className="chevron" viewBox="0 0 16 16" aria-hidden="true">
          <path d="M4 6l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>

      {open && (
        <div className="res-details">
          {detailsError && <p className="form-error">{detailsError}</p>}
          {!details && !detailsError && <p className="muted small">Loading details…</p>}
          {details && ranges.length === 0 && (
            <p className="muted small">No rooms are attached to this reservation.</p>
          )}
          {ranges.length > 0 && (
            <ul className="res-ranges">
              {ranges.map((r) => (
                <li key={`${r.date}-${r.roomNumber}-${r.start}`}>
                  <strong>Room {r.roomNumber}</strong>
                  <span className="muted">
                    Floor {r.floor} · {formatDate(r.date)} · {formatTime(r.start)} – {formatTime(r.end)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {(canCheckIn || canCheckOut || canCancel) && (
        <div className="res-actions">
          {canCancel && (
            <button
              className={`btn btn-sm ${confirmingCancel ? 'btn-danger' : 'btn-secondary'}`}
              onClick={onCancel}
              disabled={!!working}
            >
              {working === 'cancel' ? 'Cancelling…' : confirmingCancel ? 'Tap again to cancel' : 'Cancel'}
            </button>
          )}
          {canCheckIn && (
            <button className="btn btn-sm btn-primary" onClick={() => run('in', api.checkIn)} disabled={!!working}>
              {working === 'in' ? 'Checking in…' : 'Check in'}
            </button>
          )}
          {canCheckOut && (
            <button className="btn btn-sm btn-primary" onClick={() => run('out', api.checkOut)} disabled={!!working}>
              {working === 'out' ? 'Checking out…' : 'Check out'}
            </button>
          )}
        </div>
      )}
    </article>
  )
}
