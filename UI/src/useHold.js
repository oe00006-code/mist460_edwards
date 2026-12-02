import { useCallback, useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'
import { api } from './api.js'
import { HOLD_MS, MAX_SLOTS, toMinutes } from './time.js'

const sameDate = (a, b) => String(a).slice(0, 10) === String(b).slice(0, 10)

// Manages one in-progress reservation: start_reservation on the first held slot,
// hold_slot / release_slot per chip, then confirm_reservation or cancel_reservation.
// The database starts the 10-minute hold when the reservation is created.
export function useHold(user) {
  const [reservationId, setReservationId] = useState(null)
  const [startedAt, setStartedAt] = useState(null)
  const [held, setHeld] = useState(() => new Map()) // RoomAvailabilityID -> slot
  const [pending, setPending] = useState(() => new Set()) // ids with a request in flight
  const [now, setNow] = useState(() => Date.now())
  const startingRef = useRef(null)

  const active = reservationId !== null
  const remainingMs = active ? Math.max(0, startedAt + HOLD_MS - now) : HOLD_MS
  const heldSlots = [...held.values()]

  const reset = useCallback(() => {
    setReservationId(null)
    setStartedAt(null)
    setHeld(new Map())
    setPending(new Set())
    startingRef.current = null
  }, [])

  // Tick once a second while a hold is active.
  useEffect(() => {
    if (!active) return
    setNow(Date.now())
    const id = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(id)
  }, [active])

  // The hold expired: the database releases the slots on its own.
  useEffect(() => {
    if (active && remainingMs === 0) {
      toast.error('Your 10-minute hold expired', {
        description: 'The slots were released. Search again to pick new times.',
      })
      reset()
    }
  }, [active, remainingMs, reset])

  // Signing out drops any in-progress hold.
  useEffect(() => {
    if (!user) reset()
  }, [user, reset])

  const markPending = (id, on) =>
    setPending((prev) => {
      const next = new Set(prev)
      if (on) next.add(id)
      else next.delete(id)
      return next
    })

  // Why a slot can't be held right now, or null if it can.
  const blockReason = useCallback(
    (slot) => {
      if (held.has(slot.RoomAvailabilityID)) return null
      if (held.size >= MAX_SLOTS) return 'You have reached the 2-hour maximum.'
      const start = toMinutes(slot.StartTime)
      const clash = heldSlots.find(
        (h) =>
          h.RoomID !== slot.RoomID &&
          sameDate(h.AvailableDate, slot.AvailableDate) &&
          toMinutes(h.StartTime) === start,
      )
      if (clash) return `You already have Room ${clash.RoomNumber} at this time.`
      return null
    },
    [held, heldSlots],
  )

  const ensureReservation = async () => {
    if (reservationId !== null) return reservationId
    if (!startingRef.current) {
      startingRef.current = api
        .startReservation(user.AppUserID)
        .then((res) => {
          setReservationId(res.reservation_id)
          setStartedAt(Date.now())
          return res.reservation_id
        })
        .catch((err) => {
          startingRef.current = null
          throw err
        })
    }
    return startingRef.current
  }

  // Returns true when the slot was taken by someone else, so the caller can refresh results.
  const hold = async (slot) => {
    const id = slot.RoomAvailabilityID
    const reason = blockReason(slot)
    if (reason) {
      toast.error(reason)
      return false
    }
    markPending(id, true)
    try {
      const resId = await ensureReservation()
      await api.holdSlot(resId, id)
      setHeld((prev) => new Map(prev).set(id, slot))
      return false
    } catch (err) {
      toast.error(err.message)
      return /no longer available/i.test(err.message)
    } finally {
      markPending(id, false)
    }
  }

  const release = async (slot) => {
    const id = slot.RoomAvailabilityID
    markPending(id, true)
    try {
      await api.releaseSlot(reservationId, id)
      setHeld((prev) => {
        const next = new Map(prev)
        next.delete(id)
        return next
      })
    } catch (err) {
      toast.error(err.message)
    } finally {
      markPending(id, false)
    }
  }

  const confirm = async () => {
    try {
      const res = await api.confirmReservation(reservationId)
      if (res.confirmed) {
        toast.success('Reservation confirmed', { description: `Reservation #${reservationId} is booked.` })
        reset()
        return true
      }
      toast.error('Could not confirm', { description: res.status_message })
      reset()
      return false
    } catch (err) {
      toast.error(err.message)
      return false
    }
  }

  const cancel = async ({ quiet = false } = {}) => {
    if (reservationId === null) return
    try {
      await api.cancelReservation(reservationId)
      if (!quiet) toast('Reservation cancelled', { description: 'Your held slots were released.' })
    } catch (err) {
      if (!quiet) toast.error(err.message)
    } finally {
      reset()
    }
  }

  return {
    active,
    reservationId,
    remainingMs,
    held,
    heldSlots,
    pending,
    blockReason,
    hold,
    release,
    confirm,
    cancel,
  }
}
