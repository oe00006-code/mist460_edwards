import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// API routes served by FastAPI (API/main_apis.py).
// In development, Vite forwards them to Uvicorn on port 8000.
// In production, the UI and the API share the same Azure Web App URL.
const apiRoutes = [
  'authenticate_user',
  'check_room_availability',
  'start_reservation',
  'hold_slot',
  'release_slot',
  'confirm_reservation',
  'cancel_reservation',
  'get_user_reservations',
  'get_reservation_details',
  'check_in',
  'check_out',
  'get_occupancy_status_for_all_rooms',
]

export default defineConfig({
  plugins: [react()],
  server: {
    proxy: Object.fromEntries(
      apiRoutes.map((route) => [`/${route}`, 'http://127.0.0.1:8000']),
    ),
  },
  build: {
    // FastAPI serves this folder at "/" so the UI and API share one URL.
    outDir: '../API/static',
    emptyOutDir: true,
  },
})
