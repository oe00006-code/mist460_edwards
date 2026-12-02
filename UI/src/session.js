// The signed-in user is kept for this browser tab only.
const KEY = 'study-rooms-user'

export function loadUser() {
  try {
    const raw = sessionStorage.getItem(KEY)
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}

export function saveUser(user) {
  try {
    if (user) sessionStorage.setItem(KEY, JSON.stringify(user))
    else sessionStorage.removeItem(KEY)
  } catch {
    // Storage blocked (private mode): the user stays signed in until refresh.
  }
}
