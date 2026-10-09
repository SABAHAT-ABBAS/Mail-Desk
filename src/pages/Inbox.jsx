import { MoreHorizontal, RefreshCw } from 'lucide-react'
import { useParams } from 'react-router-dom'

const folderTitles = {
  inbox: 'Inbox',
  starred: 'Starred',
  important: 'Important',
  sent: 'Sent',
  drafts: 'Drafts',
  spam: 'Spam',
  trash: 'Trash',
}

function Inbox() {
  const { folder = 'inbox' } = useParams()
  const title = folderTitles[folder] ?? 'Inbox'

  return (
    <section aria-labelledby="page-title" className="mail-view">
      <div className="page-heading">
        <h1 id="page-title">{title}</h1>
        <span className="message-count">0 messages</span>
      </div>

      <div aria-label="Inbox toolbar" className="mail-toolbar" role="toolbar">
        <label aria-label="Select messages" className="select-control">
          <input aria-label="Select messages" type="checkbox" />
          <span />
        </label>
        <span className="toolbar-divider" />
        <button aria-label="Refresh" className="icon-button" title="Refresh" type="button">
          <RefreshCw aria-hidden="true" size={18} />
        </button>
        <button aria-label="More options" className="icon-button" title="More options" type="button">
          <MoreHorizontal aria-hidden="true" size={20} />
        </button>
      </div>

      <div aria-label={`${title} messages`} className="message-list-placeholder" />
    </section>
  )
}

export default Inbox