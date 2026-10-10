import { Navigate, Route, Routes } from 'react-router-dom'
import AppLayout from './components/layout/AppLayout.jsx'
import EmailDetail from './pages/EmailDetail.jsx'
import Inbox from './pages/Inbox.jsx'

function App() {
  return (
    <Routes>
      <Route element={<AppLayout />}>
        <Route index element={<Navigate to="/mail/inbox" replace />} />
        <Route path="mail" element={<Navigate to="/mail/inbox" replace />} />
        <Route path="mail/:folder" element={<Inbox />} />
        <Route path="mail/:folder/:emailId" element={<EmailDetail />} />
        <Route path="*" element={<Navigate to="/mail/inbox" replace />} />
      </Route>
    </Routes>
  )
}

export default App
