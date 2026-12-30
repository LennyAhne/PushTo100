# PushTo100

Eine eigenständige Web-App für die Liegestütz-Challenge 2027. Vom 1. Januar bis zum 31. Dezember steigt das Tagesziel von 10 auf 100. Der Wochenwurf, die Glasnavigation, der Kalender, Erfolge und der Streak mit Freeze funktionieren auf dem Gerät.

## Auf dem iPhone installieren

1. Die veröffentlichte App in Safari öffnen.
2. Unter „Teilen“ die Aktion „Zu Home-Bildschirm hinzufügen“ wählen. „Teilen“ steckt je nach Ansicht im Menü „…“.
3. „Als Web-App öffnen“ aktivieren und „Hinzufügen“ wählen.
4. Über das neue Symbol einmal mit Internetverbindung starten. In den Einstellungen auf „Offline bereit“ achten.

## Training übernehmen

Auf dem bisherigen Gerät unter Einstellungen „Backup speichern“ wählen. Die JSON-Datei in der Dateien-App sichern. Anschließend die neue App über ihr Home-Bildschirm-Symbol öffnen, in den Einstellungen „Backup importieren“ wählen, den angezeigten Stand prüfen und „Stand übernehmen“ antippen. Der CSV-Export ist für Tabellen gedacht. Die vollständige JSON-Sicherung enthält auch Wochenplan, Würfe, Freezes und Einstellungen.

## Speicherung und Datenschutz

Trainingsdaten bleiben im lokalen Browser- oder App-Speicher. Es gibt keine Benutzerkonten, Analyse-Skripte oder Trainings-API. Das Hosting liefert nur statische Dateien aus. Andere Geräte erhalten keine automatische Kopie. Regelmäßig eine private Sicherung außerhalb der App ablegen, insbesondere vor einem Gerätewechsel oder dem Löschen von App oder Website-Daten. Sicherungen gehören nie in das öffentliche Repository.

## Bereitstellung

Der Ordner `docs` enthält die vollständige, sofort veröffentlichbare App. In GitHub Pages die Quelle „Deploy from a branch“, Branch `main` und Ordner `/docs` wählen. HTTPS und ein stabiler Projektpfad sind für Service Worker und gespeicherte Daten wichtig. Der laufende Betrieb benötigt keinen Build-Server.

## Entwicklung

Für Änderungen den Quellcode in `app`, `lib` und `public` anpassen. Mit Node.js ab 22.18 und npm bauen und testen.

```sh
npm install
npm run check
npm run build
npm test
```

Danach auch den aktualisierten Ordner `docs` committen. Der Build ermittelt den Cache-Namen aus den ausgelieferten Dateien. Eine neue Fassung wird erst nach vollständiger Installation aktiv. Die Offline-Dateien werden getrennt von den Trainingseinträgen verwaltet. Der nächste Start lädt die installierte Version. Für einen lokalen Test die Dateien aus `docs` über localhost bereitstellen.

Lizenzhinweise der eingebundenen Komponenten stehen in `docs/NOTICE.txt` und `docs/Geist-OFL.txt`.
