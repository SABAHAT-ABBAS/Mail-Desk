import {
  Archive,
  ArrowLeft,
  Forward,
  Mail,
  MoreHorizontal,
  Reply,
  ShieldAlert,
  Star,
  Trash2,
} from 'lucide-react'
import { useEffect } from 'react'
import { useNavigate, useOutletContext, useParams } from 'react-router-dom'

function EmailDetail() {
  const { folder = 'inbox', emailId } = useParams()
  const { emails, markEmailRead, toggleEmailStar } = useOutletContext()
  const navigate = useNavigate()
  const email = emails.find((item) => item.id === Number(emailId))

  useEffect(() => {
    if (email && !email.isRead) {
      markEmailRead(email.id)
    }
  }, [email, markEmailRead])

  if (!email) {
    return (
      <section className="email-detail email-detail--missing">
        <p>This message could not be found.</p>
        <button className="secondary-action" onClick={() => navigate(`/mail/${folder}`)} type="button">
          Back to {folder}
        </button>
      </section>
    )
  }

  return (
    <section aria-labelledby="email-detail-subject" className="email-detail">
      <div aria-label="Message toolbar" className="detail-toolbar" role="toolbar">
        <button aria-label="Back to messages" className="icon-button" onClick={() => navigate(`/mail/${folder}`)} title="Back" type="button">
          <ArrowLeft aria-hidden="true" size={19} />
        </button>
        <span className="toolbar-divider" />
        <button aria-label="Archive" className="icon-button" title="Archive" type="button">
          <Archive aria-hidden="true" size={18} />
        </button>
        <button aria-label="Report spam" className="icon-button" title="Report spam" type="button">
          <ShieldAlert aria-hidden="true" size={18} />
        </button>
        <button aria-label="Delete" className="icon-button" title="Delete" type="button">
          <Trash2 aria-hidden="true" size={18} />
        </button>
        <button aria-label="Mark unread" className="icon-button" title="Mark unread" type="button">
          <Mail aria-hidden="true" size={18} />
        </button>
        <button aria-label="More options" className="icon-button" title="More options" type="button">
          <MoreHorizontal aria-hidden="true" size={19} />
        </button>
      </div>

      <div className="detail-content">
        <div className="detail-subject-row">
          <h1 id="email-detail-subject">{email.subject}</h1>
          <button
            aria-label={email.isStarred ? 'Remove star' : 'Add star'}
            className={`star-button detail-star${email.isStarred ? ' star-button--active' : ''}`}
            onClick={() => toggleEmailStar(email.id)}
            title={email.isStarred ? 'Remove star' : 'Add star'}
            type="button"
          >
            <Star aria-hidden="true" fill={email.isStarred ? 'currentColor' : 'none'} size={19} />
          </button>
        </div>

        <div className="message-meta">
          <div aria-hidden="true" className="sender-avatar">
            {email.sender.charAt(0).toUpperCase()}
          </div>
          <div className="sender-details">
            <strong>{email.sender}</strong>
            <span>{folder === 'sent' || folder === 'drafts' ? `to ${email.recipient}` : 'to me'}</span>
          </div>
          <time>{email.date}</time>
        </div>

        <div className="message-body">
          <p>Hello,</p>
          <p>{email.preview}</p>
          <p>
            This message is displayed using MailDesk&apos;s Phase 1 mock data. The final backend
            functionality will be connected in a later phase.
          </p>
          <p>Regards,<br />{email.sender}</p>
        </div>

        <div className="message-actions">
          <button className="secondary-action" type="button">
            <Reply aria-hidden="true" size={17} />
            Reply
          </button>
          <button className="secondary-action" type="button">
            <Forward aria-hidden="true" size={17} />
            Forward
          </button>
        </div>
      </div>
    </section>
  )
}

export default EmailDetail
