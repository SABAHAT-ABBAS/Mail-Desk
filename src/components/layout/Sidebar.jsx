import {
  Archive,
  FileText,
  Inbox as InboxIcon,
  PenLine,
  Send,
  ShieldAlert,
  Star,
  Tag,
  Trash2,
} from 'lucide-react'
import { NavLink } from 'react-router-dom'

const folders = [
  { label: 'Inbox', path: 'inbox', Icon: InboxIcon },
  { label: 'Starred', path: 'starred', Icon: Star },
  { label: 'Important', path: 'important', Icon: Tag },
  { label: 'Sent', path: 'sent', Icon: Send },
  { label: 'Drafts', path: 'drafts', Icon: FileText },
  { label: 'Archive', path: 'archive', Icon: Archive },
  { label: 'Spam', path: 'spam', Icon: ShieldAlert },
  { label: 'Trash', path: 'trash', Icon: Trash2 },
]

function Sidebar({ counts, isOpen, onCompose, onNavigate }) {
  function handleCompose() {
    onCompose()
    onNavigate()
  }

  return (
    <aside aria-label="Mail navigation" className={`sidebar${isOpen ? ' sidebar--open' : ''}`} id="mail-sidebar">
      <button className="compose-button" onClick={handleCompose} type="button">
        <PenLine aria-hidden="true" size={18} />
        <span>Compose</span>
      </button>
      <nav aria-label="Mail folders" className="folder-nav">
        {folders.map(({ label, path, Icon }) => (
          <NavLink
            className={({ isActive }) => `folder-link${isActive ? ' folder-link--active' : ''}`}
            key={path}
            onClick={onNavigate}
            to={`/mail/${path}`}
          >
            <Icon aria-hidden="true" size={19} strokeWidth={1.9} />
            <span className="folder-label">{label}</span>
            {counts[path] > 0 && (
              <span aria-label={`${counts[path]} ${label.toLowerCase()} messages`} className="folder-count">
                {counts[path]}
              </span>
            )}
          </NavLink>
        ))}
      </nav>
    </aside>
  )
}

export default Sidebar
