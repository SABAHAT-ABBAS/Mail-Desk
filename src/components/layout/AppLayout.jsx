import { useCallback, useMemo, useState } from 'react'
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

function previewFromBody(body) {
  const normalized = body.trim().replace(/\s+/g, ' ')
  if (!normalized) return 'No message content yet.'
  return normalized.length > 110 ? `${normalized.slice(0, 107)}...` : normalized
}

function AppLayout() {
  const [isSidebarOpen, setIsSidebarOpen] = useState(false)
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false)
  const [emails, setEmails] = useState(mockEmails)
  const [searchQuery, setSearchQuery] = useState('')
  const [isComposeOpen, setIsComposeOpen] = useState(false)
  const [isComposeMinimized, setIsComposeMinimized] = useState(false)
  const [draft, setDraft] = useState(emptyDraft)
  const [editingDraftId, setEditingDraftId] = useState(null)

  const folderCounts = useMemo(
    () => ({
      inbox: emails.filter((email) => email.folder === 'inbox').length,
      starred: emails.filter((email) => email.isStarred).length,
      important: emails.filter((email) => email.isImportant).length,
      sent: emails.filter((email) => email.folder === 'sent').length,
      drafts: emails.filter((email) => email.folder === 'drafts').length,
      archive: emails.filter((email) => email.folder === 'archive').length,
      spam: emails.filter((email) => email.folder === 'spam').length,
      trash: emails.filter((email) => email.folder === 'trash').length,
    }),
    [emails],
  )

  function handleMenuClick() {
    if (window.matchMedia('(max-width: 680px)').matches) {
      setIsSidebarOpen((isOpen) => !isOpen)
      return
    }

    setIsSidebarCollapsed((isCollapsed) => !isCollapsed)
  }

  function openCompose() {
    if (editingDraftId !== null) {
      setEditingDraftId(null)
      setDraft(emptyDraft)
    }
    setIsComposeOpen(true)
    setIsComposeMinimized(false)
  }

  const openDraftEditor = useCallback((email) => {
    setEditingDraftId(email.id)
    setDraft({
      to: email.recipient ?? '',
      subject: email.subject ?? '',
      body: email.body ?? email.preview ?? '',
    })
    setIsComposeOpen(true)
    setIsComposeMinimized(false)
    setIsSidebarOpen(false)
  }, [])

  function handleDraftChange(nextDraft) {
    setDraft(nextDraft)

    if (editingDraftId === null) return

    setEmails((current) =>
      current.map((email) =>
        email.id === editingDraftId
          ? {
              ...email,
              recipient: nextDraft.to,
              subject: nextDraft.subject,
              body: nextDraft.body,
              preview: previewFromBody(nextDraft.body),
            }
          : email,
      ),
    )
  }

  function closeCompose() {
    setIsComposeOpen(false)
    setIsComposeMinimized(false)

    if (editingDraftId !== null) {
      setEditingDraftId(null)
      setDraft(emptyDraft)
    }
  }

  function discardDraft() {
    if (editingDraftId !== null) {
      setEmails((current) => current.filter((email) => email.id !== editingDraftId))
    }

    setEditingDraftId(null)
    setDraft(emptyDraft)
    setIsComposeOpen(false)
    setIsComposeMinimized(false)
  }

  function sendDraft() {
    const sentPreview = previewFromBody(draft.body)

    if (editingDraftId !== null) {
      setEmails((current) =>
        current.map((email) =>
          email.id === editingDraftId
            ? {
                ...email,
                folder: 'sent',
                sender: 'Me',
                recipient: draft.to,
                subject: draft.subject || '(No subject)',
                body: draft.body,
                preview: sentPreview,
                date: 'Just now',
                isRead: true,
                previousFolder: undefined,
              }
            : email,
        ),
      )
    } else {
      setEmails((current) => {
        const nextId = current.reduce((maxId, email) => Math.max(maxId, email.id), 0) + 1
        return [
          {
            id: nextId,
            folder: 'sent',
            sender: 'Me',
            recipient: draft.to,
            subject: draft.subject || '(No subject)',
            body: draft.body,
            preview: sentPreview,
            date: 'Just now',
            isRead: true,
            isStarred: false,
            isImportant: false,
            hasAttachment: false,
          },
          ...current,
        ]
      })
    }

    setEditingDraftId(null)
    setDraft(emptyDraft)
    setIsComposeOpen(false)
    setIsComposeMinimized(false)
  }

  const markEmailsRead = useCallback((ids) => {
    const idSet = new Set(Array.isArray(ids) ? ids : [ids])
    setEmails((current) =>
      current.map((email) =>
        idSet.has(email.id) && !email.isRead ? { ...email, isRead: true } : email,
      ),
    )
  }, [])

  const markEmailsUnread = useCallback((ids) => {
    const idSet = new Set(Array.isArray(ids) ? ids : [ids])
    setEmails((current) =>
      current.map((email) =>
        idSet.has(email.id) && email.isRead ? { ...email, isRead: false } : email,
      ),
    )
  }, [])

  const markEmailRead = useCallback((id) => {
    markEmailsRead(id)
  }, [markEmailsRead])

  const toggleEmailStar = useCallback((id) => {
    setEmails((current) =>
      current.map((email) =>
        email.id === id ? { ...email, isStarred: !email.isStarred } : email,
      ),
    )
  }, [])

  const toggleEmailImportant = useCallback((ids) => {
    const idSet = new Set(Array.isArray(ids) ? ids : [ids])
    setEmails((current) =>
      current.map((email) =>
        idSet.has(email.id) ? { ...email, isImportant: !email.isImportant } : email,
      ),
    )
  }, [])

  const moveEmailsToFolder = useCallback((ids, targetFolder) => {
    const idSet = new Set(Array.isArray(ids) ? ids : [ids])
    setEmails((current) =>
      current.map((email) => {
        if (!idSet.has(email.id)) return email

        const shouldRememberFolder =
          ['archive', 'spam', 'trash'].includes(targetFolder) &&
          email.folder !== targetFolder

        return {
          ...email,
          previousFolder: shouldRememberFolder ? email.folder : email.previousFolder,
          folder: targetFolder,
        }
      }),
    )
  }, [])

  const restoreEmails = useCallback((ids) => {
    const idSet = new Set(Array.isArray(ids) ? ids : [ids])
    setEmails((current) =>
      current.map((email) => {
        if (!idSet.has(email.id)) return email

        const restoredFolder =
          email.previousFolder && !['spam', 'trash'].includes(email.previousFolder)
            ? email.previousFolder
            : 'inbox'

        return {
          ...email,
          folder: restoredFolder,
          previousFolder: undefined,
        }
      }),
    )
  }, [])

  const markNotSpam = useCallback((ids) => {
    const idSet = new Set(Array.isArray(ids) ? ids : [ids])
    setEmails((current) =>
      current.map((email) => {
        if (!idSet.has(email.id)) return email

        const restoredFolder =
          email.previousFolder && email.previousFolder !== 'spam'
            ? email.previousFolder
            : 'inbox'

        return {
          ...email,
          folder: restoredFolder === 'trash' ? 'inbox' : restoredFolder,
          previousFolder: undefined,
        }
      }),
    )
  }, [])

  return (
    <div className="app-shell">
      <Header
        onMenuClick={handleMenuClick}
        onSearchChange={setSearchQuery}
        searchQuery={searchQuery}
      />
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
          counts={folderCounts}
          isOpen={isSidebarOpen}
          onCompose={openCompose}
          onNavigate={() => setIsSidebarOpen(false)}
        />
        <main className="main-panel">
          <Outlet
            context={{
              emails,
              markEmailRead,
              markEmailsRead,
              markEmailsUnread,
              markNotSpam,
              moveEmailsToFolder,
              openDraftEditor,
              restoreEmails,
              searchQuery,
              toggleEmailImportant,
              toggleEmailStar,
            }}
          />
        </main>
      </div>

      {isComposeOpen && (
        <ComposeWindow
          draft={draft}
          isEditingDraft={editingDraftId !== null}
          isMinimized={isComposeMinimized}
          onChange={handleDraftChange}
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
