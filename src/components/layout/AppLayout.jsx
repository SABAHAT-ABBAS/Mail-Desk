import { useCallback, useState } from 'react'
import { Outlet } from 'react-router-dom'
import { mockEmails } from '../../data/mockEmails.js'
import ComposeWindow from '../email/ComposeWindow.jsx'
import Header from './Header.jsx'
import Sidebar from './Sidebar.jsx'

const emptyDraft = {
  to: '',
  subject: '',
  body: '',
}

function AppLayout() {
  const [isSidebarOpen, setIsSidebarOpen] = useState(false)
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false)
  const [emails, setEmails] = useState(mockEmails)
  const [isComposeOpen, setIsComposeOpen] = useState(false)
  const [isComposeMinimized, setIsComposeMinimized] = useState(false)
  const [draft, setDraft] = useState(emptyDraft)

  function handleMenuClick() {
    if (window.matchMedia('(max-width: 680px)').matches) {
      setIsSidebarOpen((isOpen) => !isOpen)
      return
    }

    setIsSidebarCollapsed((isCollapsed) => !isCollapsed)
  }

  function openCompose() {
    setIsComposeOpen(true)
    setIsComposeMinimized(false)
  }

  function closeCompose() {
    setIsComposeOpen(false)
    setIsComposeMinimized(false)
  }

  function discardDraft() {
    setDraft(emptyDraft)
    closeCompose()
  }

  function sendDraft() {
    setDraft(emptyDraft)
    closeCompose()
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
        <Sidebar
          isOpen={isSidebarOpen}
          onCompose={openCompose}
          onNavigate={() => setIsSidebarOpen(false)}
        />
        <main className="main-panel">
          <Outlet context={{ emails, markEmailRead, toggleEmailStar }} />
        </main>
      </div>

      {isComposeOpen && (
        <ComposeWindow
          draft={draft}
          isMinimized={isComposeMinimized}
          onChange={setDraft}
          onClose={closeCompose}
          onDiscard={discardDraft}
          onMinimize={() => setIsComposeMinimized((current) => !current)}
          onSend={sendDraft}
        />
      )}
    </div>
  )
}

export default AppLayout
