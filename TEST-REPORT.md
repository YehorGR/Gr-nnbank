# Testrapport for GrønnBank Helpdesk

**Dato** 2. desember 2026.  
**Miljø** Windows x64, Node.js 24.19.0, npm 11.17.0, SQLite 3.53.2, Vite 7.3.8 og Chrome 158.0.8127.89. Express og Vite ble testet lokalt på port 4000 og 5173.

| Kontroll | Resultat |
| --- | --- |
| `npm ci`, `npm --prefix server ci`, `npm --prefix client ci` | Avhengighetene kunne installeres fra låsefilene. |
| `npm run build` | Vite bygde frontend uten feil. Express leverte den bygde HTML-filen og ressursene. |
| `npm test` | 21 av 21 integrasjonstester bestod. Ingen ble hoppet over. |
| Nettleser mot Express | Innlogging, saksflyt, rettigheter, utlogging og feilvisning ble kontrollert mot det faktiske API-et. |
| Nettleser mot Vite | Innlogging og sakslisten fungerte gjennom utviklingsproxyen. |
| Pakke og SQLite | ZIP-filen bestod arkivkontroll. SQLite svarte `ok` på `PRAGMA integrity_check`. Alle felt fra den opprinnelige saken og nummerserien er bevart. |

## API og database

Integrasjonstestene kjører fra `server/test/helpdesk.test.js`. De starter en lokal server i produksjonsmodus og bruker midlertidige databaser.

- Helsesjekk og saksvalg svarte uten innlogging. En ukjent rute ga JSON med HTTP 404. Ugyldig og for stor JSON ga HTTP 400 og 413.
- Innlogging avviste ugyldige opplysninger. Begge demokontoene fikk riktig rolle. Beskyttede ruter krevde en gyldig sesjon. Utlogging, utløpt sesjon og passordbytte ble kontrollert.
- En vanlig bruker kunne opprette og åpne sin sak. En annen bruker fikk ikke tilgang til saken. Forsøk på redigering eller lukking fra en vanlig konto ble avvist.
- IT-kontoen kunne opprette saker, se alle saker, redigere og lukke. Saken beholdt riktig eier, og gjentatt lukking beholdt lukket status.
- Den eldre sakens data overlevde migrering. Saker og eierskap var tilgjengelige etter omstart. Produksjonsstart krevde en gyldig JWT-hemmelighet og demokontoer ble bare opprettet med eget valg.

## Kontroller i Chrome

Jeg kontrollerte innloggingssiden og saksoversikten ved 1440 og 390 piksler. Brukeroversikten ble også sjekket ved 320 piksler. På innloggingssiden fungerte tastaturfokus, vis og skjul passord og visning av feil ved feil passord.

En vanlig bruker opprettet en sak og åpnet beskrivelsen. Sesjonen ble gjenopprettet ved oppdatering av siden, og serveren avviste sesjonen etter utlogging. Administratoren fant saken med søk, endret tittel og prioritet, avbrøt en lukking og bekreftet deretter lukking. Den vanlige brukeren så den oppdaterte saken med status `Lukket`. Da nettleseren simulerte brudd mot saklisten, viste appen en feilmelding. Knappen **Oppdater** lastet listen på nytt.

En tidlig nettleserkjøring fikk tidsavbrudd ved oppdatering av siden mens Vite bygde på nytt. Den komplette testen bestod da bygget ble fullført før nettleseren startet. Den ferdige kjøringen meldte ingen uhåndterte JavaScript-feil.

## Gjenstående på Ubuntu Server

Jeg kontrollerte syntaksen i de åtte Bash-blokkene i installasjonsguiden lokalt. Kommandoene ble ikke kjørt på Ubuntu Server. Etter utrulling må IT-konsulenten kontrollere systemd-tjenesten, helsekallet og innlogging med begge roller fra en intern klient.
