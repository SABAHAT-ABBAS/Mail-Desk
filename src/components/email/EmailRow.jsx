import { Paperclip, Star } from 'lucide-react'

function EmailRow({ email, isSelected, onSelect, onToggleStar }) {
  return (
    <article className={`email-row${email.isRead ? '' : ' email-row--unread'}${isSelected ? ' email-row--selected' : ''}`}>
      <label className="email-select" aria-label={`Select email from ${email.sender}`}>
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
        onClick={() => onToggleStar(email.id)}
        title={email.isStarred ? 'Remove star' : 'Add star'}
        type="button"
      >
        <Star aria-hidden="true" fill={email.isStarred ? 'currentColor' : 'none'} size={18} />
      </button>

      <div className="email-sender" title={email.sender}>{email.sender}</div>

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
