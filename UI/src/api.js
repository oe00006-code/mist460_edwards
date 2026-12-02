// One function per FastAPI endpoint. URLs are relative because the UI and the
// API are hosted on the same Azure Web App (Vite proxies them in development).
const BASE = import.meta.env.VITE_API_BASE ?? ''

async function call(method, route, params = {}) {
  const query = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') query.append(key, String(value))
  }
  const qs = query.toString()
  const url = `${BASE}/${route}/${qs ? `?${qs}` : ''}`

  let response
  try {
    response = await fetch(url, { method })
  } catch {
    throw new Error('Could not reach the server. Check your connection and try again.')
  }

  const body = await response.json().catch(() => null)
  if (!response.ok) {
    const detail = body?.detail
    throw new Error(typeof detail === 'string' ? detail : 'Something went wrong. Please try again.')
  }
  return body
}

export const api = {
  authenticateUser: (email, password) => call('GET', 'authenticate_user', { email, password }),

  checkRoomAvailability: ({ date, startTime, endTime, seats, whiteboard }) =>
    call('GET', 'check_room_availability', {
      available_date: date,
      start_time: startTime,
      end_time: endTime,
      seats,
      whiteboard,
    }),

  startReservation: (appUserId) => call('POST', 'start_reservation', { app_user_id: appUserId }),

  holdSlot: (reservationId, roomAvailabilityId) =>
    call('POST', 'hold_slot', { reservation_id: reservationId, room_availability_id: roomAvailabilityId }),

  releaseSlot: (reservationId, roomAvailabilityId) =>
    call('POST', 'release_slot', { reservation_id: reservationId, room_availability_id: roomAvailabilityId }),

  confirmReservation: (reservationId) => call('POST', 'confirm_reservation', { reservation_id: reservationId }),

  cancelReservation: (reservationId) => call('POST', 'cancel_reservation', { reservation_id: reservationId }),

  getUserReservations: (appUserId) => call('GET', 'get_user_reservations', { app_user_id: appUserId }),

  getReservationDetails: (reservationId) => call('GET', 'get_reservation_details', { reservation_id: reservationId }),

  checkIn: (reservationId) => call('POST', 'check_in', { reservation_id: reservationId }),

  checkOut: (reservationId) => call('POST', 'check_out', { reservation_id: reservationId }),

  getOccupancyStatusForAllRooms: () => call('GET', 'get_occupancy_status_for_all_rooms'),
}
