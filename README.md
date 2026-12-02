# GrønnBank Helpdesk

GrønnBank Helpdesk er et internt system for IT-saker. Ansatte kan melde inn en sak og følge statusen. IT-konsulenter kan behandle saker fra alle ansatte.

| Rolle | Tilgang |
| --- | --- |
| `user` | Opprette saker og se sine egne saker. |
| `admin` | Opprette, søke i, vise, redigere og lukke alle saker. |

De eldre sakene i den medfølgende databasen er synlige for IT-konsulenter. De ble registrert før systemet lagret en bruker-ID på hver sak.

## Kjør lokalt

Bruk Node.js 24 LTS og kjør fra prosjektmappen. Kommandoene installerer versjonene som ligger i prosjektets låsefiler.

```bash
npm ci
npm --prefix server ci
npm --prefix client ci
```

Slå på demokontoene hvis du skal prøve skoleprosjektet lokalt.

```powershell
$env:HELPDESK_DEMO_ACCOUNTS = '1'
npm.cmd run dev
```

I Bash kan du bruke `HELPDESK_DEMO_ACCOUNTS=1 npm run dev`. Åpne adressen Vite skriver ut, vanligvis `http://localhost:5173`.

| Brukernavn | Passord | Rolle |
| --- | --- | --- |
| `admin` | `Admin123!` | IT-konsulent |
| `user` | `User123!` | Ansatt |

Demokontoene er beregnet for skolelab. Følg installasjonsguiden for å opprette personlige kontoer på serveren.

## Bygg og test

```bash
npm run build
npm test
```

Bygget ligger i `client/dist`. `npm start` starter Express på port 4000 og serverer både bygget og API-et. API-testene bruker egne midlertidige SQLite-filer.

- [Installasjon og utrulling på Ubuntu Server](INSTALLATION.md)
- [Arkitektur og API](docs/ARKITEKTUR.md)
- [Testresultater](TEST-REPORT.md)
- [Endrede filer](CHANGED-FILES.md)
