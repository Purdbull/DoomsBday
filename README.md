# Moritz' Doomsday-Geburtstag

Party-Seite für den 22.12.: Plakat und Einsatzakte, Fahrgemeinschaften und das Pixel-Spiel „Moritz muss ins Kino“.
Reine statische Seite, läuft auf GitHub Pages.

## 1. Auf GitHub Pages veröffentlichen

1. Alle Dateien dieses Ordners in ein **öffentliches** Repo legen (GitHub Pages ist im kostenlosen Plan nur für öffentliche Repos verfügbar).
2. Im Repo: **Settings → Pages → Build and deployment → Source: Deploy from a branch**, Branch `main`, Ordner `/ (root)`, speichern.
3. Nach ein bis zwei Minuten läuft die Seite unter `https://<dein-name>.github.io/<repo-name>/`.

Ohne Schritt 2 unten funktioniert schon alles außer der Fahrtenliste und der gemeinsamen Bestenliste. Bei den Fahrten erscheint dann nur der WhatsApp-Link, die Bestenliste speichert nur auf dem eigenen Gerät.

## 2. Fahrtenliste und Bestenliste einschalten (Firebase, kostenlos, etwa 10 Minuten)

1. <https://console.firebase.google.com> → **Projekt erstellen** (Google Analytics kann aus bleiben).
2. Links **Build → Firestore Database → Datenbank erstellen** → Standort `eur3 (europe-west)` → **Produktionsmodus**.
3. Reiter **Regeln**: den Inhalt von `firestore.rules` aus diesem Ordner einfügen → **Veröffentlichen**.
4. **Projekteinstellungen** (Zahnrad) → **Allgemein** → unten **App hinzufügen → Web** (`</>`), Name egal, Hosting nicht ankreuzen.
5. Aus dem angezeigten `firebaseConfig` die Werte `apiKey`, `authDomain`, `projectId` und `appId` in `config.js` eintragen, committen.

Fertig. Fahrten und Highscores erscheinen bei allen Gästen live. Der `apiKey` darf öffentlich sein, geschützt wird über die Regeln.

## Uhrzeiten ändern

Oben in `app.js`: `const CFG = { essen: '17:30', abfahrt: '19:05', treff: '19:30', ... }`.

## Dateien

- `index.html`: Seite und Stile
- `app.js`: Countdown, Dresscode, Fahrgemeinschaften
- `game.js`: Pixel-Spiel
- `config.js`: Firebase-Zugangsdaten
- `spr/`, `fonts/`: Grafiken und Schriften
