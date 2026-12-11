# Moritz' Doomsday-Geburtstag

Party-Seite für den 22.12.: Plakat und Einsatzakte, Fahrgemeinschaften und das Pixel-Spiel „Moritz muss ins Kino“.
Reine statische Seite, läuft auf GitHub Pages.

## 1. Auf GitHub Pages veröffentlichen

1. Alle Dateien dieses Ordners in ein **öffentliches** Repo legen (GitHub Pages ist im kostenlosen Plan nur für öffentliche Repos verfügbar).
2. Im Repo: **Settings → Pages → Build and deployment → Source: Deploy from a branch**, Branch `main`, Ordner `/ (root)`, speichern.
3. Nach ein bis zwei Minuten läuft die Seite unter `https://<dein-name>.github.io/<repo-name>/`.

Ohne Schritt 2 unten funktioniert schon alles außer der Fahrtenliste und der gemeinsamen Bestenliste. Bei den Fahrten erscheint dann nur der WhatsApp-Link, die Bestenliste speichert nur auf dem eigenen Gerät.

## 2. Fahrtenliste und Bestenliste einschalten (Firebase Realtime Database, kostenlos)

1. <https://console.firebase.google.com> → Projekt → **Build → Realtime Database → Datenbank erstellen** (Standort Europa, **gesperrter Modus**).
2. Reiter **Regeln**: alles löschen, den Inhalt von `database.rules.json` einfügen → **Veröffentlichen**.
3. **Projekteinstellungen → Allgemein → App hinzufügen → Web** (`</>`), Hosting nicht ankreuzen.
4. Aus `firebaseConfig` die Werte `apiKey`, `authDomain`, `databaseURL`, `projectId`, `appId` in `config.js` eintragen.
5. Schutz vor Bots: Alle Daten liegen unter einem geheimen Pfad (`dbKey` in `config.js`), den auch `database.rules.json` kennt. Alles außerhalb ist gesperrt, und das Wurzelverzeichnis lässt sich nicht auflisten. Wer einen neuen Schlüssel will, ändert ihn an beiden Stellen gleich.

Fertig. Fahrten und Highscores erscheinen bei allen Gästen live. `apiKey` darf öffentlich sein, geschützt wird über die Regeln und den geheimen Pfad.

## Uhrzeiten ändern

Oben in `app.js`: `const CFG = { essen: '17:30', abfahrt: '19:05', treff: '19:30', ... }`.

## Dateien

- `index.html`: Seite und Stile
- `app.js`: Countdown, Dresscode, Fahrgemeinschaften
- `game.js`: Pixel-Spiel
- `config.js`: Firebase-Zugangsdaten
- `database.rules.json`: Regeln für die Realtime Database
- `spr/`, `fonts/`: Grafiken und Schriften
