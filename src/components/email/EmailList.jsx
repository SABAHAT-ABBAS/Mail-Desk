import EmailRow from './EmailRow.jsx'

function EmailList({ emails, folder, onOpenDraft, selectedIds, onSelect, onToggleStar }) {
  if (emails.length === 0) {
    return (
      <div className="empty-mail-state">
        <p>No messages in this folder.</p>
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
