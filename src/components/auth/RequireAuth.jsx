import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../../context/auth.js'

function RequireAuth() {
  const { status, retrySession } = useAuth()
  const location = useLocation()

  if (status === 'checking') {
    return (
      <main className="auth-page">
        <section aria-live="polite" className="auth-card">
          <strong>Checking your session...</strong>
        </section>
      </main>
    )
  }

  if (status === 'unavailable') {
    return (
      <main className="auth-page">
        <section aria-live="polite" className="auth-card">
          <h1>MailDesk is unavailable</h1>
          <p>Could not validate your session with the backend. Check the API and database connection.</p>
          <button className="auth-submit" onClick={retrySession} type="button">Try again</button>
        </section>
      </main>
    )
  }

  if (status !== 'authenticated') {
    return <Navigate replace state={{ from: location }} to="/login" />
  }

  return <Outlet />
}

export default RequireAuth
