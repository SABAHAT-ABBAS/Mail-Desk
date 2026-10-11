import {
  Link,
  Maximize2,
  Minimize2,
  Paperclip,
  Send,
  Trash2,
  X,
} from 'lucide-react'

function ComposeWindow({
  draft,
  isEditingDraft,
  isMinimized,
  onChange,
  onClose,
  onDiscard,
  onMinimize,
  onSend,
}) {
  function updateField(field, value) {
    onChange({ ...draft, [field]: value })
  }

  return (
    <section
      aria-label="Compose new message"
      className={`compose-window${isMinimized ? ' compose-window--minimized' : ''}`}
    >
      <header className="compose-header">
        <strong>{isEditingDraft ? 'Edit Draft' : 'New Message'}</strong>
        <div className="compose-header-actions">
          <button
            aria-label={isMinimized ? 'Restore compose window' : 'Minimize compose window'}
            className="compose-header-button"
            onClick={onMinimize}
            title={isMinimized ? 'Restore' : 'Minimize'}
            type="button"
          >
            {isMinimized ? <Maximize2 aria-hidden="true" size={15} /> : <Minimize2 aria-hidden="true" size={15} />}
          </button>
          <button
            aria-label="Close compose window"
            className="compose-header-button"
            onClick={onClose}
            title="Close"
            type="button"
          >
            <X aria-hidden="true" size={17} />
          </button>
        </div>
      </header>

      {!isMinimized && (
        <>
          <div className="compose-fields">
            <label className="compose-field">
              <span>To</span>
              <input
                aria-label="Recipients"
                onChange={(event) => updateField('to', event.target.value)}
                placeholder="Recipients"
                type="email"
                value={draft.to}
              />
            </label>
            <label className="compose-field">
              <span>Subject</span>
              <input
                aria-label="Subject"
                onChange={(event) => updateField('subject', event.target.value)}
                placeholder="Subject"
                type="text"
                value={draft.subject}
              />
            </label>
          </div>

          <textarea
            aria-label="Message body"
            className="compose-body"
            onChange={(event) => updateField('body', event.target.value)}
            placeholder="Write your message..."
            value={draft.body}
          />

          <footer className="compose-footer">
            <div className="compose-footer-left">
              <button className="send-button" onClick={onSend} type="button">
                <Send aria-hidden="true" size={16} />
                Send
              </button>
              <button
                aria-label="Attach file — available in Phase 2"
                className="compose-tool-button"
                disabled
                title="Attachments will be connected in Phase 2"
                type="button"
              >
                <Paperclip aria-hidden="true" size={18} />
              </button>
              <button
                aria-label="Insert link — available in Phase 2"
                className="compose-tool-button"
                disabled
                title="Rich compose tools will be connected in Phase 2"
                type="button"
              >
                <Link aria-hidden="true" size={18} />
              </button>
            </div>
            <button
              aria-label="Discard draft"
              className="compose-tool-button compose-discard"
              onClick={onDiscard}
              title="Discard draft"
              type="button"
            >
              <Trash2 aria-hidden="true" size={18} />
            </button>
          </footer>
        </>
      )}
    </section>
  )
}

export default ComposeWindow
