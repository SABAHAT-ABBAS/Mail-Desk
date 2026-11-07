import { CircleHelp, LogOut, Mail, Menu, Search, Settings, X } from 'lucide-react'

function Header({ onMenuClick, onSearchChange, searchQuery, user, onLogout }) {
  return (
    <header className="app-header">
      <div className="header-brand">
        <button
          aria-label="Toggle navigation"
          className="icon-button menu-button"
          onClick={onMenuClick}
          type="button"
        >
          <Menu aria-hidden="true" size={21} />
        </button>
        <a aria-label="MailDesk home" className="brand" href="/mail/inbox">
          <span aria-hidden="true" className="brand-mark">
            <Mail size={20} strokeWidth={2.2} />
          </span>
          <span>MailDesk</span>
        </a>
      </div>

      <form
        aria-label="Email search"
        className="search-box"
        onSubmit={(event) => event.preventDefault()}
        role="search"
      >
        <Search aria-hidden="true" size={20} />
        <input
          aria-label="Search mail"
          onChange={(event) => onSearchChange(event.target.value)}
          placeholder="Search mail"
          type="search"
          value={searchQuery}
        />
        {searchQuery && (
          <button
            aria-label="Clear search"
            className="search-clear-button"
            onClick={() => onSearchChange('')}
            title="Clear search"
            type="button"
          >
            <X aria-hidden="true" size={16} />
          </button>
        )}
      </form>

      <div className="header-actions">
        <button
          aria-label="Help — available in Phase 2"
          className="icon-button"
          disabled
          title="Help center will be connected in Phase 2"
          type="button"
        >
          <CircleHelp aria-hidden="true" size={20} />
        </button>
        <button
          aria-label="Settings — available in Phase 2"
          className="icon-button"
          disabled
          title="Settings will be connected in Phase 2"
          type="button"
        >
          <Settings aria-hidden="true" size={20} />
        </button>
        <span aria-label={user?.email} className="profile-avatar" title={user?.email}>
          {user?.name?.charAt(0).toUpperCase() || 'U'}
        </span>
        <button
          aria-label="Sign out"
          className="icon-button header-logout"
          onClick={onLogout}
          title="Sign out"
          type="button"
        >
          <LogOut aria-hidden="true" size={19} />
        </button>
      </div>
    </header>
  )
}

export default Header
