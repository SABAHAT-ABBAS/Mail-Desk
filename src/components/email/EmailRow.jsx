import { Paperclip, Star } from 'lucide-react'
import { useNavigate } from 'react-router-dom'

function EmailRow({ email, folder, isSelected, onOpenDraft, onSelect, onToggleStar }) {
  const navigate = useNavigate()
  const primaryLabel =
    folder === 'sent' || folder === 'drafts' ? `To: ${email.recipient}` : email.sender

  function openEmail() {
    if (folder === 'drafts') {
      onOpenDraft(email)
      return
    }

    navigate(`/mail/${folder}/${email.id}`)
  }

  function handleRowKeyDown(event) {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      openEmail()
    }
  }

  return (
    <article
      className={`email-row${email.isRead ? '' : ' email-row--unread'}${isSelected ? ' email-row--selected' : ''}`}
      onClick={openEmail}
      onKeyDown={handleRowKeyDown}
      role="button"
      tabIndex={0}
    >
      <label
        aria-label={`Select email from ${email.sender}`}
        className="email-select"
        onClick={(event) => event.stopPropagation()}
      >
        <input
          checked={isSelected}
          onChange={() => onSelect(email.id)}
          type="checkbox"
        />
        <span />
      </label>

      <button
        aria-label={email.isStarred ? 'Remove star' : 'Add star'}
        className={`star-button${email.isStarred ? ' star-button--active' : ''}`}
        onClick={(event) => {
          event.stopPropagation()
          onToggleStar(email.id)
        }}
        title={email.isStarred ? 'Remove star' : 'Add star'}
        type="button"
      >
        <Star aria-hidden="true" fill={email.isStarred ? 'currentColor' : 'none'} size={18} />
      </button>

      <div className="email-sender" title={primaryLabel}>
        {folder === 'drafts' && <span className="draft-label">Draft </span>}
        {primaryLabel}
      </div>

      <div className="email-summary">
        <span className="email-subject">{email.subject}</span>
        <span aria-hidden="true" className="email-separator"> — </span>
        <span className="email-preview">{email.preview}</span>
      </div>

      {email.hasAttachment && (
        <Paperclip aria-label="Has attachment" className="attachment-icon" size={16} />
      )}

      <time className="email-date">{email.date}</time>
    </article>
  )
}

export default EmailRow
