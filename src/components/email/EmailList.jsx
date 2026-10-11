import { Inbox, Search } from 'lucide-react'
import EmailRow from './EmailRow.jsx'

function EmailList({
  emails,
  folder,
  onOpenDraft,
  searchQuery,
  selectedIds,
  onSelect,
  onToggleStar,
}) {
  if (emails.length === 0) {
    const isSearching = Boolean(searchQuery.trim())

    return (
      <div className="empty-mail-state">
        <span aria-hidden="true" className="empty-mail-icon">
          {isSearching ? <Search size={24} /> : <Inbox size={24} />}
        </span>
        <strong>{isSearching ? 'No matching messages' : 'Nothing here yet'}</strong>
        <p>
          {isSearching
            ? `No messages in ${folder} match “${searchQuery}”.`
            : 'Messages for this folder will appear here.'}
        </p>
      </div>
    )
  }

  return (
    <div aria-label="Email messages" className="email-list" role="list">
      {emails.map((email) => (
        <div key={email.id} role="listitem">
          <EmailRow
            email={email}
            folder={folder}
            isSelected={selectedIds.includes(email.id)}
            onOpenDraft={onOpenDraft}
            onSelect={onSelect}
            onToggleStar={onToggleStar}
          />
        </div>
      ))}
    </div>
  )
}

export default EmailList
