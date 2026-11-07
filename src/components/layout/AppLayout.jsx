import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Outlet } from 'react-router-dom'
import {
  bulkMessageAction,
  deleteMessage,
  getMessages,
  sendMessage,
  updateMessage,
} from '../../services/api.js'
import { useAuth } from '../../context/auth.js'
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
  const [emails, setEmails] = useState([])
  const [searchQuery, setSearchQuery] = useState('')
  const [isComposeOpen, setIsComposeOpen] = useState(false)
  const [isComposeMinimized, setIsComposeMinimized] = useState(false)
  const [draft, setDraft] = useState(emptyDraft)
  const [editingDraftId, setEditingDraftId] = useState(null)
  const [isEditingExistingDraft, setIsEditingExistingDraft] = useState(false)
  const { user, logout, invalidateSession } = useAuth()
  const [requestError, setRequestError] = useState('')
  const saveDraftTimer = useRef(null)

  const replaceMessages = useCallback((messages) => {
    setEmails(Array.isArray(messages) ? messages : [])
  }, [])

  useEffect(() => {
    let active = true

    async function initializeMailbox() {
      try {
        const response = await getMessages('all', '')
        if (active) {
          replaceMessages(response.messages)
          setRequestError('')
        }
      } catch (error) {
        if (!active) return

        replaceMessages([])
        if (error.status === 401) {
          invalidateSession()
        } else {
          setRequestError(error.message)
        }
      }
    }

    initializeMailbox()
    return () => {
      active = false
      window.clearTimeout(saveDraftTimer.current)
    }
  }, [invalidateSession, replaceMessages, user?.id])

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

  const mergeMessages = useCallback((messages) => {
    const updatedMessages = Array.isArray(messages) ? messages : [messages]
    setEmails((current) =>
      current.map((email) => {
        const updated = updatedMessages.find((message) => message?.id === email.id)
        return updated ? { ...email, ...updated } : email
      }),
    )
  }, [])

  const handleRequestError = useCallback((error) => {
    if (error.status === 401) {
      setEmails([])
      setIsComposeOpen(false)
      invalidateSession()
    }
    setRequestError(error.message)
  }, [invalidateSession])

  async function openCompose() {
    if (!user) return

    setRequestError('')
    try {
      const { message } = await sendMessage({
        to: '',
        subject: '',
        body: '',
        folder: 'drafts',
      })
      setEmails((current) => [message, ...current])
      setEditingDraftId(message.id)
      setIsEditingExistingDraft(false)
      setDraft(emptyDraft)
      setIsComposeOpen(true)
      setIsComposeMinimized(false)
    } catch (error) {
      handleRequestError(error)
    }
  }

  const openDraftEditor = useCallback((email) => {
    window.clearTimeout(saveDraftTimer.current)
    setEditingDraftId(email.id)
    setIsEditingExistingDraft(true)
    setDraft({
      to: email.recipient ?? '',
      subject: email.subject ?? '',
      body: email.body ?? email.preview ?? '',
    })
    setIsComposeOpen(true)
    setIsComposeMinimized(false)
    setIsSidebarOpen(false)
    setRequestError('')
  }, [])

  async function persistDraft(id, nextDraft) {
    const { message } = await updateMessage(id, 'updateDraft', {
      recipient: nextDraft.to,
      subject: nextDraft.subject,
      body: nextDraft.body,
    })
    mergeMessages(message)
  }

  function handleDraftChange(nextDraft) {
    setDraft(nextDraft)
    setRequestError('')

    if (editingDraftId === null) return

    window.clearTimeout(saveDraftTimer.current)
    const id = editingDraftId
    saveDraftTimer.current = window.setTimeout(() => {
      persistDraft(id, nextDraft).catch(handleRequestError)
    }, 500)
  }

  async function closeCompose() {
    window.clearTimeout(saveDraftTimer.current)
    if (editingDraftId !== null) {
      try {
        await persistDraft(editingDraftId, draft)
      } catch (error) {
        handleRequestError(error)
        return
      }
    }

    setIsComposeOpen(false)
    setIsComposeMinimized(false)
    setEditingDraftId(null)
    setIsEditingExistingDraft(false)
    setDraft(emptyDraft)
  }

  async function discardDraft() {
    window.clearTimeout(saveDraftTimer.current)
    if (editingDraftId !== null) {
      try {
        await deleteMessage(editingDraftId)
      } catch (error) {
        handleRequestError(error)
        return
      }
      setEmails((current) => current.filter((email) => email.id !== editingDraftId))
    }

    setEditingDraftId(null)
    setIsEditingExistingDraft(false)
    setDraft(emptyDraft)
    setIsComposeOpen(false)
    setIsComposeMinimized(false)
    setRequestError('')
  }

  async function sendDraft() {
    window.clearTimeout(saveDraftTimer.current)
    setRequestError('')

    try {
      let message
      if (editingDraftId !== null) {
        const response = await updateMessage(editingDraftId, 'sendDraft', {
          recipient: draft.to,
          subject: draft.subject,
          body: draft.body,
        })
        message = response.message
      } else {
        const response = await sendMessage({ ...draft, folder: 'sent' })
        message = response.message
      }

      setEmails((current) => {
        const exists = current.some((email) => email.id === message.id)
        return exists
          ? current.map((email) => (email.id === message.id ? { ...email, ...message } : email))
          : [message, ...current]
      })
      setEditingDraftId(null)
      setIsEditingExistingDraft(false)
      setDraft(emptyDraft)
      setIsComposeOpen(false)
      setIsComposeMinimized(false)
    } catch (error) {
      handleRequestError(error)
    }
  }

  const markEmailsRead = useCallback(async (ids) => {
    try {
      const response = await bulkMessageAction('markRead', ids)
      mergeMessages(response.messages)
      setRequestError('')
    } catch (error) {
      handleRequestError(error)
    }
  }, [handleRequestError, mergeMessages])

  const markEmailsUnread = useCallback(async (ids) => {
    try {
      const response = await bulkMessageAction('markUnread', ids)
      mergeMessages(response.messages)
      setRequestError('')
    } catch (error) {
      handleRequestError(error)
    }
  }, [handleRequestError, mergeMessages])

  const markEmailRead = useCallback((id) => {
    markEmailsRead([id])
  }, [markEmailsRead])

  const toggleEmailStar = useCallback(async (id) => {
    try {
      const response = await updateMessage(id, 'toggleStar')
      mergeMessages(response.message)
      setRequestError('')
    } catch (error) {
      handleRequestError(error)
    }
  }, [handleRequestError, mergeMessages])

  const toggleEmailImportant = useCallback(async (ids) => {
    try {
      const response = await bulkMessageAction('toggleImportant', ids)
      mergeMessages(response.messages)
      setRequestError('')
    } catch (error) {
      handleRequestError(error)
    }
  }, [handleRequestError, mergeMessages])

  const moveEmailsToFolder = useCallback(async (ids, targetFolder) => {
    try {
      const response = await bulkMessageAction('moveToFolder', ids, { targetFolder })
      mergeMessages(response.messages)
      setRequestError('')
    } catch (error) {
      handleRequestError(error)
    }
  }, [handleRequestError, mergeMessages])

  const restoreEmails = useCallback(async (ids) => {
    try {
      const response = await bulkMessageAction('restore', ids)
      mergeMessages(response.messages)
      setRequestError('')
    } catch (error) {
      handleRequestError(error)
    }
  }, [handleRequestError, mergeMessages])

  const markNotSpam = useCallback(async (ids) => {
    try {
      const response = await bulkMessageAction('markNotSpam', ids)
      mergeMessages(response.messages)
      setRequestError('')
    } catch (error) {
      handleRequestError(error)
    }
  }, [handleRequestError, mergeMessages])

  const outletContext = {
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
  }

  return (
    <div className="app-shell">
      <Header
        onLogout={async () => {
          try {
            await logout()
          } catch (error) {
            handleRequestError(error)
          }
        }}
        onMenuClick={handleMenuClick}
        onSearchChange={setSearchQuery}
        searchQuery={searchQuery}
        user={user}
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
          {requestError && <p className="folder-note" role="alert">{requestError}</p>}
          <Outlet context={outletContext} />
        </main>
      </div>

      {isComposeOpen && (
        <ComposeWindow
          draft={draft}
          isEditingDraft={isEditingExistingDraft}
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
