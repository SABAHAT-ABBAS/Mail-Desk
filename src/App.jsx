import { Navigate, Route, Routes } from 'react-router-dom'
import AppLayout from './components/layout/AppLayout.jsx'
import Inbox from './pages/Inbox.jsx'

function App() {
  return (
    <Routes>
      <Route element={<AppLayout />}>
        <Route index element={<Navigate to="/mail/inbox" replace />} />
        <Route path="mail" element={<Navigate to="/mail/inbox" replace />} />
        <Route path="mail/:folder" element={<Inbox />} />
        <Route path="*" element={<Navigate to="/mail/inbox" replace />} />
      </Route>
    </Routes>
  )
}

export default App
