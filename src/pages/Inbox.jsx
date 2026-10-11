import {
  Inbox as InboxIcon,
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
  spam: 'Spam',
  trash: 'Trash',
}

const folderNotes = {
  spam: 'Messages that may be unwanted or suspicious appear here.',
  trash: 'Messages moved to Trash appear here.',
}

function Inbox() {
  const { folder = 'inbox' } = useParams()
  const {
    emails,
    markNotSpam,
    moveEmailsToFolder,
    restoreEmails,
    toggleEmailImportant,
    toggleEmailStar,
  } = useOutletContext()
  const title = folderTitles[folder] ?? 'Inbox'
  const [selectedIds, setSelectedIds] = useState([])

  const visibleEmails = useMemo(() => {
    if (folder === 'starred') return emails.filter((email) => email.isStarred)
    if (folder === 'important') return emails.filter((email) => email.isImportant)
    return emails.filter((email) => email.folder === folder)
  }, [emails, folder])

  const visibleIdSet = new Set(visibleEmails.map((email) => email.id))
  const activeSelectedIds = selectedIds.filter((id) => visibleIdSet.has(id))
  const allVisibleSelected =
    visibleEmails.length > 0 && visibleEmails.every((email) => activeSelectedIds.includes(email.id))

  function handleSelectAll() {
    if (allVisibleSelected) {
      const visibleIds = new Set(visibleEmails.map((email) => email.id))
      setSelectedIds((current) => current.filter((id) => !visibleIds.has(id)))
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

  return (
    <section aria-labelledby="page-title" className="mail-view">
      <div className="page-heading">
        <div>
          <h1 id="page-title">{title}</h1>
          {folderNotes[folder] && <p className="folder-note">{folderNotes[folder]}</p>}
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
            {folder === 'trash' && (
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

            {folder !== 'trash' && folder !== 'spam' && (
              <>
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
            <button aria-label="Refresh" className="icon-button" title="Refresh" type="button">
              <RefreshCw aria-hidden="true" size={18} />
            </button>
            <button aria-label="More options" className="icon-button" title="More options" type="button">
              <MoreHorizontal aria-hidden="true" size={20} />
            </button>
          </>
        )}
      </div>

      <EmailList
        emails={visibleEmails}
        folder={folder}
        onSelect={handleSelect}
        onToggleStar={toggleEmailStar}
        selectedIds={activeSelectedIds}
      />
    </section>
  )
}

export default Inbox
