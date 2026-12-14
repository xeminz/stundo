# Stundo

**Wissen, was heute ansteht.** Hausübungen, Tests und Stundenplan in einer App, mit Erinnerung nach Schulschluss und KI-Lernplan.

👉 **Website:** https://xeminz.github.io/stundo/
👉 **App:** https://xeminz.github.io/stundo/app/

Kostenlos · ohne Konto · ohne Werbung · läuft im Browser auf iPhone, Android und Laptop.

## Funktionen

- **Heute:** HÜ-Check nach Schulschluss, Lernaufgabe des Tages, bald fällige HÜs, nächste Tests, Stunden heute/morgen
- **Hausübungen:** eintragen, bearbeiten, abhaken (auch per Wischen). Das Abgabedatum wird als nächste Stunde im Fach vorgeschlagen
- **Tests:** Countdown, Stoff eintragen, **KI-Lernplan** (Google Gemini, eigener kostenloser Schlüssel) mit abhakbaren Tagesaufgaben
- **Stundenplan verbinden:** Kalender-Link (iCal, z. B. WebUntis), .ics-Datei, Foto/Screenshot (z. B. EduPage oder Papier, die KI liest ihn aus) oder selbst eintragen. Ferien und Mitteilungs-Pause einstellbar
- **Sync:** Laptop und Handy über einen zufälligen Sync-Code verbinden, ohne Konto
- **Mitteilungen:**
  - 5 Minuten nach der letzten Stunde (laut eigenem Stundenplan): „Schule aus! Hast du heute eine HÜ bekommen?“. Nicht an Ferientagen und nicht, wenn du schon geantwortet hast
  - 7 Tage vor einem Test „Schick mir den Stoff“, am Vortag eine Erinnerung, dazu die Lernplan-Aufgabe des Tages
  - Am Laptop und auf Android mit den Knöpfen **Keine HÜ** / **HÜ eintragen**. Auf dem iPhone erlaubt Apple bei Web-Apps keine Knöpfe, ein Tipp öffnet direkt das passende Fenster
- **iPhone-Extras:**
  - Widgets für Home- und Sperrbildschirm über die Gratis-App [Scriptable](https://apps.apple.com/app/scriptable/id1405459188), das mittlere mit den Knöpfen „Keine HÜ“ und „+ HÜ eintragen“
  - „Keine HÜ“ und „HÜ eintragen“ auch über Siri, Action-Button und Kurzbefehle
  - Rote Zahl am App-Symbol (HÜs bis morgen), nach unten ziehen zum Aktualisieren
- **Updates nur auf Knopfdruck:** Die App zeigt „Update verfügbar“ mit „Was ist neu“ und wechselt erst, wenn man auf „Aktualisieren“ tippt

## Aufbau

| Datei | Inhalt |
|---|---|
| `index.html`, `site.css`, `site/` | Website (Startseite mit Animationen) |
| `impressum/`, `datenschutz/` | Rechtliche Seiten |
| `app/index.html`, `app/app.js` | Die App (reines HTML/CSS/JS, kein Build) |
| `app/timetable.js` | Stundenplan verbinden: Kalender-Link, .ics-Datei, Foto (KI) oder selbst eintragen |
| `app/changelog.json` | „Was ist neu“ für den Update-Knopf |
| `app/config.js` | Adresse des Servers |
| `sw.js`, `manifest.webmanifest`, `icons/` | Installierbare App, Offline-Start, Updates, Push-Mitteilungen |
| `widget/stundo-scriptable.js` | iPhone-Widgets und Kurzbefehle (Scriptable) |
| `worker/` | Server (Cloudflare Worker): Sync-Speicher (KV), Mitteilungen per Cron alle 5 Minuten, Widget-Daten, Kalender-Import |
| `tools/` | Icons und VAPID-Schlüssel erzeugen |

## Lokal ausprobieren

```
node tools/gen-vapid.mjs > worker/.dev.vars
cd worker && npm install && npx wrangler dev --test-scheduled
node dev-server.mjs        # in einem zweiten Fenster → http://localhost:5174/stundo/
cd worker && npm test      # Tests für Verschlüsselung, Erinnerungen, Sync, Widget, Sicherheit
```

## Neue Version veröffentlichen

1. In `sw.js` die `VERSION` erhöhen (z. B. 1.2.2 → 1.3.0).
2. Oben in `app/changelog.json` einen Eintrag mit Version, Datum und den Neuerungen ergänzen.
3. Server-Änderungen: `cd worker && npx wrangler deploy`.
4. Hochladen. Die App lädt das Update im Hintergrund und zeigt „Aktualisieren“ mit „Was ist neu“. Ohne Tipp darauf ändert sich nichts.

## Server einrichten (einmalig)

```
cd worker
npx wrangler login
npx wrangler kv namespace create SP          # id in wrangler.toml eintragen
node ../tools/gen-vapid.mjs                  # VAPID_PUBLIC in wrangler.toml eintragen
npx wrangler secret put VAPID_PRIVATE        # VAPID_PRIVATE einfügen
npx wrangler deploy                          # Adresse danach in app/config.js eintragen
```

## Datenschutz

Keine Konten, keine Cookies, kein Tracking. Details: [Datenschutzerklärung](https://xeminz.github.io/stundo/datenschutz/) · [Impressum](https://xeminz.github.io/stundo/impressum/)

Probleme oder Ideen? [Issue anlegen](https://github.com/xeminz/stundo/issues).
