import { useCallback, useEffect, useState } from 'react'
import { api } from '../api.js'

const REFRESH_MS = 15000

// get_occupancy_status_for_all_rooms: Vacant = green, Occupied = red.
export default function RoomStatus() {
  const [rooms, setRooms] = useState(null)
  const [error, setError] = useState('')
  const [updatedAt, setUpdatedAt] = useState(null)

  const load = useCallback(async () => {
    try {
      const res = await api.getOccupancyStatusForAllRooms()
      setRooms(res.data)
      setError('')
      setUpdatedAt(new Date())
    } catch (err) {
      setError(err.message)
    }
  }, [])

  useEffect(() => {
    load()
    const id = setInterval(() => {
      if (document.visibilityState === 'visible') load()
    }, REFRESH_MS)
    const onVisible = () => document.visibilityState === 'visible' && load()
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      clearInterval(id)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [load])

  const sorted = rooms
    ? [...rooms].sort((a, b) =>
        String(a.RoomNumber ?? a.RoomID).localeCompare(String(b.RoomNumber ?? b.RoomID), undefined, { numeric: true }),
      )
    : []
  const available = sorted.filter((r) => r.RoomOccupancyStatus !== 'Occupied').length

  return (
    <section>
      <div className="page-head">
        <div>
          <h1>Room status</h1>
          <p className="muted">
            {rooms
              ? `${available} of ${sorted.length} rooms available right now`
              : 'Checking which rooms are in use…'}
          </p>
        </div>
        <div className="legend" aria-hidden="true">
          <span className="legend-item">
            <span className="dot dot-green" /> Available
          </span>
          <span className="legend-item">
            <span className="dot dot-red" /> Occupied
          </span>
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

      {!rooms && !error && (
        <div className="room-grid">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="card room-card skeleton" />
          ))}
        </div>
      )}

      {rooms && sorted.length === 0 && <p className="empty">No rooms have been set up yet.</p>}

      {rooms && sorted.length > 0 && (
        <div className="room-grid stagger">
          {sorted.map((room) => {
            const occupied = room.RoomOccupancyStatus === 'Occupied'
            return (
              <article key={room.RoomID} className="card room-card" data-status={occupied ? 'occupied' : 'available'}>
                <div className="room-card-top">
                  <h2>Room {room.RoomNumber ?? room.RoomID}</h2>
                  <span className={`pill ${occupied ? 'pill-red' : 'pill-green'}`}>
                    <span className={`dot ${occupied ? 'dot-red' : 'dot-green'}`} />
                    {occupied ? 'Occupied' : 'Available'}
                  </span>
                </div>
                <dl className="room-facts">
                  {room.Floor != null && (
                    <div>
                      <dt>Floor</dt>
                      <dd>{room.Floor}</dd>
                    </div>
                  )}
                  {room.Seats != null && (
                    <div>
                      <dt>Seats</dt>
                      <dd>{room.Seats}</dd>
                    </div>
                  )}
                  {room.Whiteboard != null && (
                    <div>
                      <dt>Whiteboard</dt>
                      <dd>{room.Whiteboard ? 'Yes' : 'No'}</dd>
                    </div>
                  )}
                </dl>
              </article>
            )
          })}
        </div>
      )}

      {updatedAt && (
        <p className="muted small updated">
          Updated {updatedAt.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit', second: '2-digit' })} ·
          refreshes every 15 seconds
        </p>
      )}
    </section>
  )
}
