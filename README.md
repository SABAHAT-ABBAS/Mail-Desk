# MailDesk

MailDesk is a responsive web-based email client GUI built for an internship project. The interface is inspired by familiar desktop mail clients while keeping its own lightweight visual style.

## Phase 1 Status

Phase 1 focuses on the frontend GUI and local mock interactions only. It does not connect to a real mail server or database yet.

Implemented in the current Phase 1 build:

- Responsive header and folder navigation
- Inbox, Starred, Important, Sent, Drafts, Archive, Spam and Trash views
- Mock email data with read/unread, starred and important states
- Message selection and bulk local actions
- Open/read email detail view
- Local search across sender, recipient, subject and preview text
- Archive, Trash, Spam, Restore and Not Spam behavior
- Compose window with minimize, close and discard actions
- Draft editing through the Compose window
- Local Send behavior that moves composed/draft messages into Sent
- Live sidebar message counts
- Responsive layouts for desktop, tablet and mobile
- Clear empty/search-result states

Controls that require a backend, mail service, authentication or richer editor support are visibly marked as unavailable for Phase 1.

## Planned Phase 2

Phase 2 will connect the GUI to actual application functionality, including:

- Node.js / Express backend
- MySQL database
- Authentication and user accounts
- Real email sending/receiving integration
- Attachments
- Reply and Forward workflows
- Settings and profile functionality

## Tech Stack

- React
- Vite
- React Router
- Lucide React
- CSS
- Local mock data/state for Phase 1

## Run Locally

From the project directory:

```bash
npm install
npm run dev
```

Then open:

```text
http://localhost:5173/
```

The app redirects to the Inbox automatically.

## Validation

Run the project checks with:

```bash
npm run lint
npm run build
```

## Project Structure

```text
src/
  components/
    email/
    layout/
  data/
  pages/
  styles/
  App.jsx
  main.jsx
```

## Repository

GitHub: https://github.com/SABAHAT-ABBAS/Mail-Desk

---

MailDesk Phase 1 is intentionally frontend-focused. Server, database and real email functionality will be introduced in Phase 2.
