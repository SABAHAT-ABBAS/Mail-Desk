import {
  Archive,
  Inbox as InboxIcon,
  Mail,
  MailOpen,
  MoreHorizontal,
  RefreshCw,
  ShieldAlert,
  Tag,
  Trash2,
  Undo2,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import { useOutletContext, useParams } from 'react-router-dom'
import EmailList from '../components/email/EmailList.jsx'

const folderTitles = {
  inbox: 'Inbox',
  starred: 'Starred',
  important: 'Important',
  sent: 'Sent',
  drafts: 'Drafts',
  archive: 'Archive',
  spam: 'Spam',
  trash: 'Trash',
}

const folderNotes = {
  archive: 'Archived messages are kept here until you restore or move them.',
  spam: 'Messages that may be unwanted or suspicious appear here.',
  trash: 'Messages moved to Trash appear here.',
}

function Inbox() {
  const { folder = 'inbox' } = useParams()
  const {
    emails,
    isRefreshing,
    isSearchLoading,
    markEmailsRead,
    markEmailsUnread,
    markNotSpam,
    moveEmailsToFolder,
    openDraftEditor,
    refreshMessages,
    restoreEmails,
    searchResults,
    searchQuery,
    toggleEmailImportant,
    toggleEmailStar,
  } = useOutletContext()
  const title = folderTitles[folder] ?? 'Inbox'
  const [selectedIds, setSelectedIds] = useState([])

  const visibleEmails = useMemo(() => {
    const sourceEmails = searchQuery.trim() ? searchResults : emails
    let folderEmails
    if (folder === 'starred') {
      folderEmails = sourceEmails.filter((email) => email.isStarred)
    } else if (folder === 'important') {
      folderEmails = sourceEmails.filter((email) => email.isImportant)
    } else {
      folderEmails = sourceEmails.filter((email) => email.folder === folder)
    }

    return folderEmails
  }, [emails, folder, searchQuery, searchResults])

  const visibleIdSet = new Set(visibleEmails.map((email) => email.id))
  const activeSelectedIds = selectedIds.filter((id) => visibleIdSet.has(id))
  const allVisibleSelected =
    visibleEmails.length > 0 && visibleEmails.every((email) => activeSelectedIds.includes(email.id))

  function handleSelectAll() {
    if (allVisibleSelected) {
      setSelectedIds((current) => current.filter((id) => !visibleIdSet.has(id)))
      return
    }

    setSelectedIds((current) => [
      ...new Set([...current, ...visibleEmails.map((email) => email.id)]),
    ])
  }

  function handleSelect(id) {
    setSelectedIds((current) =>
      current.includes(id) ? current.filter((selectedId) => selectedId !== id) : [...current, id],
    )
  }

  function runSelectionAction(action) {
    action(activeSelectedIds)
    setSelectedIds([])
  }

  const selectedEmails = emails.filter((email) => activeSelectedIds.includes(email.id))
  const hasUnreadSelected = selectedEmails.some((email) => !email.isRead)
  const hasReadSelected = selectedEmails.some((email) => email.isRead)

  return (
    <section aria-labelledby="page-title" className="mail-view">
      <div className="page-heading">
        <div>
          <h1 id="page-title">{title}</h1>
          {folderNotes[folder] && <p className="folder-note">{folderNotes[folder]}</p>}
          {searchQuery && (
            <p className="folder-note">
              {isSearchLoading ? 'Searching…' : `Showing results for “${searchQuery}”`}
            </p>
          )}
        </div>
        <span className="message-count">
          {visibleEmails.length} {visibleEmails.length === 1 ? 'message' : 'messages'}
        </span>
      </div>

      <div aria-label={`${title} toolbar`} className="mail-toolbar" role="toolbar">
        <label aria-label="Select messages" className="select-control">
          <input
            aria-label="Select all visible messages"
            checked={allVisibleSelected}
            onChange={handleSelectAll}
            type="checkbox"
          />
          <span />
        </label>
        <span className="toolbar-divider" />

        {activeSelectedIds.length > 0 ? (
          <>
            {hasUnreadSelected && (
              <button
                aria-label="Mark selected messages as read"
                className="icon-button"
                onClick={() => runSelectionAction(markEmailsRead)}
                title="Mark as read"
                type="button"
              >
                <MailOpen aria-hidden="true" size={18} />
              </button>
            )}

            {hasReadSelected && (
              <button
                aria-label="Mark selected messages as unread"
                className="icon-button"
                onClick={() => runSelectionAction(markEmailsUnread)}
                title="Mark as unread"
                type="button"
              >
                <Mail aria-hidden="true" size={18} />
              </button>
            )}

            {(folder === 'trash' || folder === 'archive') && (
              <button
                aria-label="Restore selected messages"
                className="icon-button"
                onClick={() => runSelectionAction(restoreEmails)}
                title="Restore"
                type="button"
              >
                <Undo2 aria-hidden="true" size={18} />
              </button>
            )}

            {folder === 'spam' && (
              <button
                aria-label="Mark selected messages as not spam"
                className="icon-button"
                onClick={() => runSelectionAction(markNotSpam)}
                title="Not spam"
                type="button"
              >
                <InboxIcon aria-hidden="true" size={18} />
              </button>
            )}

            {folder !== 'trash' && folder !== 'spam' && folder !== 'archive' && (
              <>
                <button
                  aria-label="Archive selected messages"
                  className="icon-button"
                  onClick={() => runSelectionAction((ids) => moveEmailsToFolder(ids, 'archive'))}
                  title="Archive"
                  type="button"
                >
                  <Archive aria-hidden="true" size={18} />
                </button>
                <button
                  aria-label="Move selected messages to trash"
                  className="icon-button"
                  onClick={() => runSelectionAction((ids) => moveEmailsToFolder(ids, 'trash'))}
                  title="Move to Trash"
                  type="button"
                >
                  <Trash2 aria-hidden="true" size={18} />
                </button>
                <button
                  aria-label="Mark selected messages as spam"
                  className="icon-button"
                  onClick={() => runSelectionAction((ids) => moveEmailsToFolder(ids, 'spam'))}
                  title="Report spam"
                  type="button"
                >
                  <ShieldAlert aria-hidden="true" size={18} />
                </button>
              </>
            )}

            <button
              aria-label="Toggle important for selected messages"
              className="icon-button"
              onClick={() => runSelectionAction(toggleEmailImportant)}
              title="Toggle important"
              type="button"
            >
              <Tag aria-hidden="true" size={18} />
            </button>
          </>
        ) : (
          <>
            <button
              aria-label={isRefreshing ? 'Refreshing messages' : 'Refresh'}
              aria-busy={isRefreshing}
              className={`icon-button${isRefreshing ? ' icon-button--loading' : ''}`}
              disabled={isRefreshing}
              onClick={refreshMessages}
              title={isRefreshing ? 'Refreshing messages' : 'Refresh'}
              type="button"
            >
              <RefreshCw aria-hidden="true" size={18} />
            </button>
            <button
              aria-label="More options — available in Phase 2"
              className="icon-button"
              disabled
              title="Additional message actions will be connected in Phase 2"
              type="button"
            >
              <MoreHorizontal aria-hidden="true" size={20} />
            </button>
          </>
        )}
      </div>

      <EmailList
        emails={visibleEmails}
        folder={folder}
        onOpenDraft={openDraftEditor}
        searchQuery={searchQuery}
        onSelect={handleSelect}
        onToggleStar={toggleEmailStar}
        selectedIds={activeSelectedIds}
      />
    </section>
  )
}

export default Inbox
