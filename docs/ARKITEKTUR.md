# Arkitektur og kodeforklaring

```text
Nettleser → React → HTTP /api → Express → SQLite
```

I utvikling videresender Vite kall til `/api` på port 4000. I drift leverer Express både `client/dist` og API-et fra samme adresse. SQLite åpnes av Express-prosessen.

## Innlogging og tilgang

Ved innlogging sammenligner serveren passordet med en bcrypt-hash i databasen. React får et signert JWT og legger det ved API-kall som `Authorization: Bearer <token>`. Fanen gjenoppretter sesjonen med `GET /api/auth/me` når siden lastes på nytt. Sesjonen varer i opptil åtte timer. Ved utlogging fjernes sesjonen både fra serveren og fra fanen når API-kallet når frem.

Express sjekker rolle og eierskap før det leser eller endrer en sak. Vanlige brukere får bare sine egne saker, og nye saker knyttes til innlogget bruker. IT-konsulenter kan behandle hele sakslisten. Saker fra den gamle databasen beholder innmelderfeltet, men har ingen kobling til en konto og vises for IT-konsulenter.

## Filer å kjenne til

| Fil eller mappe | Oppgave |
| --- | --- |
| `client/src/App.jsx` og `client/src/components/` | React-visning for innlogging og saksbehandling. |
| `client/src/api/` | HTTP-kall, sesjonstoken og feilmeldinger. |
| `server/src/app.js` | Kobler HTTP-rutene til Express og leverer det bygde grensesnittet. |
| `server/src/routes/` og `server/src/controllers/` | Kobler endepunktene til innlogging og saksbehandling. |
| `server/src/middleware/` | Sjekker tilgang og sender HTTP-feil. |
| `server/src/database/` | Åpner SQLite og oppgraderer skjemaet ved oppstart. |
| `server/src/config/ticketOptions.js` | Tillatte kategorier, prioriteter og statuser. |
| `server/test/` | Integrasjonstester som kjører mot midlertidige databaser. |

## API-ruter

Forvent JSON når en rute har en responskropp. Ved feil returnerer API-et en passende HTTP-status og et JSON-objekt med feltet `error`.

| Metode og sti | Hvem har tilgang | Resultat ved suksess |
| --- | --- | --- |
| `GET /api/health` | Alle | `200` og `{"status":"ok"}`. |
| `POST /api/auth/login` | Alle | `200` med sesjonstoken og brukerinformasjon ved riktig brukernavn og passord. |
| `GET /api/auth/me` | Innlogget | `200` med innlogget bruker. |
| `POST /api/auth/logout` | Innlogget | `204` etter at sesjonen er avsluttet. |
| `GET /api/tickets/options` | Alle | `200` med kategorier, prioriteter og statuser. |
| `GET /api/tickets` | Innlogget | `200` med saksliste. Vanlige brukere ser egne saker. |
| `GET /api/tickets/:id` | Eier eller IT-konsulent | `200` med den valgte saken. |
| `POST /api/tickets` | Innlogget | `201` med den opprettede saken. |
| `PUT /api/tickets/:id` | IT-konsulent | `200` med den oppdaterte saken. |
| `PATCH /api/tickets/:id/close` | IT-konsulent | `200` med status `Lukket`. |

Saksobjektene inneholder saksnummer (`id`), tittel, beskrivelse, innmelder, kategori, prioritet, status og tidsstempler. `PUT` sender hele skjemaet med `title`, `description`, `requester`, `category`, `priority` og `status`. `POST` tar de samme feltene. For en vanlig bruker henter serveren innmelder fra kontoen og setter startstatus til `Åpen`.

`400` viser til et ugyldig kall, `401` til manglende eller ugyldig innlogging og `403` til manglende rettigheter. `404` brukes når en rute eller sak ikke er tilgjengelig. Saksdetaljer returnerer også `404` hvis saken tilhører en annen bruker. `413` brukes når forespørselen er for stor. `415` viser til en tegnkoding eller komprimering serveren ikke støtter.
