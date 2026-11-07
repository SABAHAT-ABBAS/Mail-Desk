import { Navigate, Route, Routes } from 'react-router-dom'
import RequireAuth from './components/auth/RequireAuth.jsx'
import AppLayout from './components/layout/AppLayout.jsx'
import { AuthProvider } from './context/AuthContext.jsx'
import { useAuth } from './context/auth.js'
import AuthPage from './pages/AuthPage.jsx'
import EmailDetail from './pages/EmailDetail.jsx'
import Inbox from './pages/Inbox.jsx'

function HomeRedirect() {
  const { status } = useAuth()

  if (status === 'checking') {
    return <main className="auth-page"><section className="auth-card">Checking your session...</section></main>
  }

  if (status === 'unavailable') {
    return <Navigate replace to="/login" state={{ apiUnavailable: true }} />
  }

  return <Navigate replace to={status === 'authenticated' ? '/mail/inbox' : '/login'} />
}

function App() {
  return (
    <AuthProvider>
      <Routes>
        <Route path="/" element={<HomeRedirect />} />
        <Route path="/login" element={<AuthPage mode="login" />} />
        <Route path="/register" element={<AuthPage mode="register" />} />
        <Route element={<RequireAuth />}>
          <Route element={<AppLayout />}>
            <Route path="mail" element={<Navigate to="/mail/inbox" replace />} />
            <Route path="mail/:folder" element={<Inbox />} />
            <Route path="mail/:folder/:emailId" element={<EmailDetail />} />
          </Route>
        </Route>
        <Route path="*" element={<Navigate replace to="/" />} />
      </Routes>
    </AuthProvider>
  )
}

export default App
