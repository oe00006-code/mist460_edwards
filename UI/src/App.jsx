import { useState } from 'react'
import { loadUser, saveUser } from './session.js'
import { useHold } from './useHold.js'
import SignIn from './pages/SignIn.jsx'
import RoomStatus from './pages/RoomStatus.jsx'
import FindRoom from './pages/FindRoom.jsx'
import MyReservations from './pages/MyReservations.jsx'
import HoldBar from './components/HoldBar.jsx'

const TABS = [
  { id: 'status', label: 'Room status' },
  { id: 'find', label: 'Find a room' },
  { id: 'mine', label: 'My reservations' },
]

export default function App() {
  const [user, setUser] = useState(loadUser)
  const [tab, setTab] = useState('status')
  const [reservationsVersion, setReservationsVersion] = useState(0)
  const hold = useHold(user)

  if (!user) {
    return (
      <SignIn
        onSignIn={(u) => {
          saveUser(u)
          setUser(u)
        }}
      />
    )
  }

  const signOut = async () => {
    if (hold.active) await hold.cancel({ quiet: true })
    saveUser(null)
    setUser(null)
    setTab('status')
  }

  const onConfirmed = () => {
    setReservationsVersion((v) => v + 1)
    setTab('mine')
  }

  return (
    <div className="app" data-holding={hold.active}>
      <header className="topbar">
        <div className="topbar-inner">
          <div className="brand">
            <span className="brand-mark" aria-hidden="true" />
            Study Rooms
          </div>
          <nav className="tabs" aria-label="Sections">
            {TABS.map((t) => (
              <button
                key={t.id}
                className="tab"
                aria-current={tab === t.id ? 'page' : undefined}
                onClick={() => setTab(t.id)}
              >
                {t.label}
              </button>
            ))}
          </nav>
          <div className="account">
            <span className="account-name">{user.FirstName}</span>
            <button className="btn btn-ghost btn-sm" onClick={signOut}>
              Sign out
            </button>
          </div>
        </div>
      </header>

      <main className="page">
        {tab === 'status' && <RoomStatus />}
        {tab === 'find' && <FindRoom hold={hold} />}
        {tab === 'mine' && <MyReservations user={user} version={reservationsVersion} />}
      </main>

      <HoldBar hold={hold} onConfirmed={onConfirmed} onFind={() => setTab('find')} showFind={tab !== 'find'} />
    </div>
  )
}
