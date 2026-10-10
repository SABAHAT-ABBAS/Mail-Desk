import { useCallback, useState } from 'react'
import { Outlet } from 'react-router-dom'
import { mockEmails } from '../../data/mockEmails.js'
import Header from './Header.jsx'
import Sidebar from './Sidebar.jsx'

function AppLayout() {
  const [isSidebarOpen, setIsSidebarOpen] = useState(false)
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false)
  const [emails, setEmails] = useState(mockEmails)

  function handleMenuClick() {
    if (window.matchMedia('(max-width: 680px)').matches) {
      setIsSidebarOpen((isOpen) => !isOpen)
      return
    }

    setIsSidebarCollapsed((isCollapsed) => !isCollapsed)
  }

  const markEmailRead = useCallback((id) => {
    setEmails((current) =>
      current.map((email) =>
        email.id === id && !email.isRead ? { ...email, isRead: true } : email,
      ),
    )
  }, [])

  const toggleEmailStar = useCallback((id) => {
    setEmails((current) =>
      current.map((email) =>
        email.id === id ? { ...email, isStarred: !email.isStarred } : email,
      ),
    )
  }, [])

  return (
    <div className="app-shell">
      <Header onMenuClick={handleMenuClick} />
      <div className={`workspace${isSidebarCollapsed ? ' workspace--sidebar-collapsed' : ''}`}>
        {isSidebarOpen && (
          <button
            aria-label="Close navigation"
            className="sidebar-backdrop"
            onClick={() => setIsSidebarOpen(false)}
            type="button"
          />
        )}
        <Sidebar isOpen={isSidebarOpen} onNavigate={() => setIsSidebarOpen(false)} />
        <main className="main-panel">
          <Outlet context={{ emails, markEmailRead, toggleEmailStar }} />
        </main>
      </div>
    </div>
  )
}

export default AppLayout
