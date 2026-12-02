# Installasjon av GrønnBank Helpdesk på Ubuntu Server

Veiledningen er for IT-konsulenter som skal oppdatere eller installere hjelpdesk på `GB-SRV01`. Prosjektmappen er `/home/gbadmin/helpdesk/extracted/Gronnbank`. Express bruker port `4000`. Bruk serverens eksisterende adresse og tilgangsregler.

## 1. Klargjør serveren og bygg i en egen mappe

Bruk [Node.js 24 LTS](https://nodejs.org/en/download/archive/v24) og npm. For systemd må Node være tilgjengelig i den vanlige systemstien, for eksempel `/usr/bin/node` eller `/usr/local/bin/node`. Installer kommandolinjeverktøyene hvis de mangler. `make`, `g++` og Python trengs hvis `better-sqlite3` må bygges for serveren.

```bash
sudo apt-get update
sudo apt-get install ca-certificates curl unzip rsync sqlite3 openssl python3 make g++ iproute2
node --version
npm --version
```

Overfør `Gronnbank-FINAL.zip` til `/home/gbadmin/helpdesk/`. Kjør resten av installasjonen i Bash som `gbadmin`, med `sudo` der det står oppgitt.

```bash
base=/home/gbadmin/helpdesk
app="$base/extracted/Gronnbank"
stage="$(mktemp -d "$base/gronnbank-release.XXXXXX")"
unzip -q "$base/Gronnbank-FINAL.zip" -d "$stage"
cd "$stage/Gronnbank"
npm ci
npm --prefix server ci
npm --prefix client ci
npm run build
npm test
```

Fortsett når både bygget og testene er ferdige uten feil.

## 2. Ta sikkerhetskopi og behold databasen

Stopp den eksisterende Helpdesk-tjenesten før filene kopieres. Sett `service=gronnbank-helpdesk` for installasjonen i denne guiden, eller bruk det etablerte tjenestenavnet. Kjør `sudo systemctl stop "$service"` når tjenesten finnes. Hvis den gamle prosessen ble startet manuelt, stopp den fra terminalen den kjører i. Kontroller at porten er ledig med `ss -ltn 'sport = :4000'`.

Hvis eksisterende tjeneste har `HELPDESK_DB_PATH`, sett `db` nedenfor til den aktive databasens absolutte sti. Bruk samme sti i tjenestens miljøfil senere. Avbryt hvis den konfigurerte databasefilen er borte.

```bash
backup="$(mktemp -d "$base/gronnbank-backup.XXXXXX")"
db="$app/server/data/helpdesk.sqlite"

if [ ! -f "$db" ] && { [ -e "$db-wal" ] || [ -e "$db-shm" ]; }; then
  printf 'SQLite-hovedfilen mangler. Undersøk databasen før oppdatering.\n' >&2
  exit 1
fi

if [ -d "$app" ]; then
  rsync -a --exclude 'node_modules/' --exclude '/server/data/' "$app/" "$backup/project/" || exit 1
fi

if [ -f "$db" ]; then
  sqlite3 "$db" ".backup '$backup/helpdesk.sqlite'" || exit 1
  test "$(sqlite3 -readonly "$backup/helpdesk.sqlite" 'PRAGMA integrity_check;')" = ok || exit 1
fi
```

Den medfølgende databasen inneholder prosjektets opprinnelige sak og brukes bare ved ny installasjon.

Prøv oppgraderingen av databaseskjemaet på en kopi hvis serveren har en annen database enn den som følger med. Kjør fra den midlertidige prosjektmappen.

```bash
if [ -f "$backup/helpdesk.sqlite" ]; then
  cd "$stage/Gronnbank"
  cp "$backup/helpdesk.sqlite" "$stage/migreringstest.sqlite"
  HELPDESK_DB_PATH="$stage/migreringstest.sqlite" HELPDESK_DEMO_ACCOUNTS=0 \
    NODE_ENV=production JWT_SECRET="$(openssl rand -hex 32)" \
    node --input-type=module -e "await import('./server/src/app.js')"
  sqlite3 -readonly "$stage/migreringstest.sqlite" 'PRAGMA integrity_check;'
fi
```

Fortsett etter at appen har lastet uten feil og SQLite svarer `ok`.

```bash
install -d "$app"
rsync -a --exclude '/server/data/' "$stage/Gronnbank/" "$app/" || exit 1

if [ "$db" = "$app/server/data/helpdesk.sqlite" ] && [ ! -e "$db" ]; then
  if [ ! -d "$app/server/data" ]; then
    install -d -m 700 "$app/server/data" || exit 1
  fi
  install -m 600 "$stage/Gronnbank/server/data/helpdesk.sqlite" "$db" || exit 1
fi
test -f "$db" && test -w "$db" && test -w "$(dirname "$db")" || exit 1
```

Applikasjonen må ha skrivetilgang til den aktive SQLite-filen og mappen den ligger i. Første oppstart oppgraderer skjemaet for brukere, sesjoner og eierskap. Bruk konsistente SQLite-sikkerhetskopier også etter installasjon. [SQLite om WAL-filer](https://sqlite.org/wal.html)

## 3. Sett opp kontoer og tjeneste

Ved oppdatering bruker du tjenestens eksisterende miljøfil. Ved ny installasjon kan du lage `/etc/gronnbank-helpdesk.env` som vist nedenfor. Behold miljøfilen på serveren med tilgang bare for root. En stabil JWT-hemmelighet lar gyldige sesjoner overleve en vanlig omstart.

```bash
sudo sh -c '
  umask 077
  if [ ! -e /etc/gronnbank-helpdesk.env ]; then
    secret="$(openssl rand -hex 32)" || exit 1
    printf "NODE_ENV=production\nPORT=4000\nJWT_SECRET=%s\nHELPDESK_DEMO_ACCOUNTS=0\n" "$secret" > /etc/gronnbank-helpdesk.env
  fi
'
sudo chmod 600 /etc/gronnbank-helpdesk.env
```

Kontroller i miljøfilen at `NODE_ENV=production`, `PORT=4000`, `HELPDESK_DEMO_ACCOUNTS=0` og at `JWT_SECRET` har minst 32 byte. Behold eventuelle etablerte verdier for `HELPDESK_DB_PATH` og `CLIENT_ORIGIN`. For en standardinstallasjon bruker appen `server/data/helpdesk.sqlite`.

Opprett IT-kontoen i prosjektmappen. Velg et personlig brukernavn med bokstaver a–z, tall, punktum, understrek eller bindestrek. Det første tegnet må være en bokstav eller et tall. Kjør kommandoen på nytt med en annen konto og rollen `user` for ansatte. Passord må ha minst 12 tegn og høyst 72 UTF-8-byte.

```bash
cd "$app"
export HELPDESK_DB_PATH="$db"
read -r -s -p 'Passord for it-konsulent: ' passord
printf '\n'
printf '%s\n' "$passord" | npm --prefix server run create-user -- it-konsulent admin
unset passord
```

For passordbytte kan du bruke samme fremgangsmåte med `npm --prefix server run set-password -- it-konsulent` etter pipen. Kontroller kontoene fra en tidligere installasjon. Å slå av demoseeding fjerner ingen kontoer. Hvis demokontoer allerede er opprettet i den aktive databasen, bytt begge passordene før løsningen tas i bruk. Passordbytte avslutter pågående sesjoner for kontoen.

Behold eksisterende tjeneste ved oppdatering. Kontroller at tjenesten bruker riktig prosjektmappe, Node-versjon og miljøfil. For en ny tjeneste setter du `service=gronnbank-helpdesk` og lagrer følgende i `/etc/systemd/system/gronnbank-helpdesk.service`.

```ini
[Unit]
Description=GrønnBank Helpdesk
After=network.target

[Service]
Type=simple
User=gbadmin
WorkingDirectory=/home/gbadmin/helpdesk/extracted/Gronnbank
EnvironmentFile=/etc/gronnbank-helpdesk.env
ExecStart=/usr/bin/env node server/src/server.js
Restart=on-failure
UMask=0077

[Install]
WantedBy=multi-user.target
```

Kjør `sudo systemctl daemon-reload` hvis tjenestefilen ble opprettet eller endret. Kjør `sudo systemctl enable "$service"` ved førstegangsinstallasjon. Start deretter tjenesten og sjekk status.

```bash
sudo systemctl restart "$service"
sudo systemctl status "$service" --no-pager
curl --fail --silent --show-error http://127.0.0.1:4000/api/health
```

Helsekallet skal gi `{"status":"ok"}`. Bruk `sudo journalctl -u "$service" -n 50 --no-pager` hvis tjenesten stopper. Bruk eksisterende intern HTTPS-adresse for passord og sesjoner i ordinær drift. Port 4000 er egnet til lokal helsesjekk og eventuell lokal proxy.

## 4. Kontroller fra en klient

1. Logg inn med en vanlig brukerkonto, opprett en testsak og sjekk at listen bare viser saker som tilhører kontoen.
2. Logg ut. Logg inn med IT-kontoen, finn saken, endre prioritet og lukk den.
3. Logg inn med den vanlige brukerkontoen igjen. Kontroller at saken er lukket.

Hvis en oppdatering må rulles tilbake, stopp tjenesten og ta en ny SQLite-backup av aktive data. Gjenopprett forrige programversjon fra `$backup/project` og installer avhengighetene for den versjonen. Hvis det gamle programmet krever det gamle databaseskjemaet, kjør `sqlite3 "$db" ".restore '$backup/helpdesk.sqlite'"` mens tjenesten er stoppet. Kontroller deretter `PRAGMA integrity_check;`. Endringer etter oppdateringen ligger i den nye sikkerhetskopien.
