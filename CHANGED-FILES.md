# Endrede filer

## Endret

- `README.md`
- `client/index.html`
- `client/src/App.jsx`
- `client/src/api/ticketsApi.js`
- `client/src/components/Header.jsx`
- `client/src/components/TicketForm.jsx`
- `client/src/components/TicketSummary.jsx`
- `client/src/components/TicketTable.jsx`
- `client/src/styles.css`
- `client/src/utils/date.js`
- `docs/ARKITEKTUR.md`
- `docs/INSTALLASJON.md`
- `outputs/GronnBank_Helpdesk_arkitektur.svg`
- `package.json`
- `server/package-lock.json`
- `server/package.json`
- `server/src/app.js`
- `server/src/controllers/ticketController.js`
- `server/src/database/database.js`
- `server/src/middleware/errorHandler.js`
- `server/src/routes/ticketRoutes.js`

## Lagt til

- `CHANGED-FILES.md`
- `INSTALLATION.md`
- `TEST-REPORT.md`
- `client/src/components/Brand.jsx`
- `client/src/components/LoginForm.jsx`
- `client/src/components/TicketWorkspace.jsx`
- `server/src/config/authConfig.js`
- `server/src/controllers/authController.js`
- `server/src/database/manageUsers.js`
- `server/src/database/sessions.js`
- `server/src/database/users.js`
- `server/src/middleware/auth.js`
- `server/src/routes/authRoutes.js`
- `server/test/helpdesk.test.js`

## Bygg og database

`client/dist/` er bygd på nytt. Følgende filer følger med.

- `client/dist/assets/index-CnKYH5tA.js`
- `client/dist/assets/index-DeCLkRC4.css`
- `client/dist/index.html`

En SQLite-kopi i `server/data/helpdesk.sqlite` samler den opprinnelige hovedfilen og WAL-dataene.
Den inneholder den samme saken og de samme opprinnelige tabellene. SQLite oppretter egne WAL-filer
ved kjøring. Installer pakkene fra låsefilene på maskinen der de skal brukes.
