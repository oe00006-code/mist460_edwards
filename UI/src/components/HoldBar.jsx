import { useState } from 'react'
import { MAX_SLOTS, SLOT_MINUTES, formatCountdown, formatDate, formatDuration, formatTime, groupIntoRanges } from '../time.js'

// Sticky bar shown while slots are held: what's held, 2-hour meter, 10-minute countdown.
export default function HoldBar({ hold, onConfirmed, onFind, showFind }) {
  const [working, setWorking] = useState(null) // 'confirm' | 'cancel'
  const open = hold.active
  const count = hold.heldSlots.length
  const minutes = count * SLOT_MINUTES
  const urgent = hold.remainingMs <= 2 * 60 * 1000
  const ranges = groupIntoRanges(hold.heldSlots)

  const confirm = async () => {
    setWorking('confirm')
    const ok = await hold.confirm()
    setWorking(null)
    if (ok) onConfirmed()
  }

  const cancel = async () => {
    setWorking('cancel')
    await hold.cancel()
    setWorking(null)
  }

  return (
    <aside className="holdbar" data-open={open} aria-hidden={!open} inert={!open}>
      <div className="holdbar-inner">
        <div className="holdbar-info">
          <div className="holdbar-title">
            <strong>{count ? `${formatDuration(minutes)} held` : 'No slots held'}</strong>
            <span className="muted small">of 2 h max</span>
          </div>
          <div className="meter" role="meter" aria-valuemin={0} aria-valuemax={MAX_SLOTS} aria-valuenow={count} aria-label="Time held">
            {Array.from({ length: MAX_SLOTS }, (_, i) => (
              <span key={i} data-on={i < count} />
            ))}
          </div>
          {ranges.length > 0 && (
            <ul className="holdbar-ranges">
              {ranges.map((r) => (
                <li key={`${r.date}-${r.roomNumber}-${r.start}`}>
                  Room {r.roomNumber} · {formatDate(r.date)} · {formatTime(r.start)}–{formatTime(r.end)}
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="holdbar-timer" data-urgent={urgent} aria-live="off">
          <span className="small muted">Hold expires in</span>
          <span className="countdown">{formatCountdown(hold.remainingMs)}</span>
        </div>

        <div className="holdbar-actions">
          {showFind && (
            <button className="btn btn-ghost" onClick={onFind}>
              Add slots
            </button>
          )}
          <button className="btn btn-secondary" onClick={cancel} disabled={!!working}>
            {working === 'cancel' ? 'Cancelling…' : 'Cancel'}
          </button>
          <button className="btn btn-primary" onClick={confirm} disabled={!!working || count === 0}>
            {working === 'confirm' ? 'Confirming…' : 'Confirm reservation'}
          </button>
        </div>
      </div>
    </aside>
  )
}
