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

Ohne Liga bleiben Trainingsdaten im lokalen Browser- oder App-Speicher. Mit Liga wird der Trainingsstand einschließlich Plan und Einstellungen bei Cloudflare synchronisiert. Die Anmeldung erfolgt über Firebase. Die E-Mail ist für andere Mitglieder nicht sichtbar. Regelmäßig eine private Sicherung außerhalb der App ablegen, insbesondere vor einem Gerätewechsel oder dem Löschen von App oder Website-Daten. Sicherungen gehören nie in das öffentliche Repository.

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

## Optionale Web-Push-Mitteilungen

Die Web-App funktioniert ohne Anmeldung und ohne Push-Dienst. Für die optionalen Erinnerungen benötigt sie einen separaten Cloudflare Worker mit einem SQLite Durable Object je Gerät. [Dienst bereitstellen](https://deploy.workers.cloudflare.com/?url=https://github.com/LennyAhne/PushTo100) oder nach npm install mit npx wrangler deploy veröffentlichen. Die workers.dev-Adresse in den Mitteilungseinstellungen eintragen, sofern sie nicht in app/push-host.ts vorkonfiguriert wurde. Nur die eigene vertrauenswürdige Adresse verwenden. Die Web-App wird weiter aus docs auf GitHub Pages ausgeliefert.

Auf iOS zuerst über das Home-Bildschirm-Symbol öffnen, dann Einstellungen → Mitteilungen. Die Zeiten gelten für Berlin. Der Wochenwurf erfolgt jeweils am ersten Tag eines Challenge-Blocks von sieben Tagen. Die Streak-Warnung setzt eine aktive Serie voraus. Die Testmitteilung benötigt Internet. Zustellung und Zeitpunkt hängen auch von Netzwerk, Fokus und den Mitteilungseinstellungen ab.

Der Dienst erhält erst beim Einschalten die Push-Subscription und den Versandplan mit Ausnahmen, aus denen sich ein erledigtes Ziel, Freeze oder Wurf bzw. eine aktive Serie ableiten lassen. Er speichert keine Satzzahlen oder Trainingshistorie. Nach Änderungen ohne Internet die App online öffnen, um veraltete Erinnerungen zu vermeiden. Unter Mitteilungen ausschalten wird der Plan samt Schlüsseln beim Dienst gelöscht. Gerätetoken und Push-Einstellungen sind nicht Bestandteil des Trainingsbackups.

## Freundesliga

Im Worker FIREBASE_KEY (Web-API-Key des Firebase-Projekts), OWNER_EMAIL (private Admin-Adresse) und OWNER_UID (exakte Firebase-Nutzer-ID des persönlich zugeordneten Admin-Kontos) als Secrets setzen. Der Web-API-Key wird für den Firebase-Client ausgeliefert und ist kein Zugangsgeheimnis. Nur für Firebase Authentication und Token Service freigeben. E-Mail/Passwort in Firebase aktivieren. Zugriff auf die Liga nur mit gültigem Firebase-Konto und einem von der Ligaleitung erlaubten Beitrittsweg. Die E-Mail ist nicht automatisch verifiziert; bei offenem Beitritt kann sich jeder registrieren. Nur die hinterlegte Admin-Nutzer-ID zusammen mit der hinterlegten E-Mail kann beim ersten Beitritt das Codefeld leer lassen. Passwortzurücksetzung setzt weiterhin zustellbare E-Mails voraus. Ohne Konfiguration bleibt der Dienst geschlossen. Das SQLite Durable Object LEAGUE ist getrennt von den Push-Abos. Nur eigene Backups importieren. Auch nach der Abmeldung bleiben nach Konto getrennte lokale Daten auf dem Gerät. Auf gemeinsam genutzten Geräten Browserdaten nach externem Backup und erfolgreicher Synchronisierung löschen.

### Ligaverwaltung

Unter Ranking → Ligaverwaltung kann die Ligaleitung einen gemeinsamen Code setzen, den allgemeinen Beitritt schließen oder öffnen. Einweg-Links sind unabhängig davon ein- und ausschaltbar. Anfangs gelten nur die bisherigen Einweg-Links. Den gemeinsamen Code vor dem Speichern kopieren und separat zur normalen App-Adresse weitergeben. Der Server speichert einen gesalzenen Prüfwert. Das Verlassen des Code-Modus entfernt diesen Prüfwert. Ein Wechsel berührt bestehende Mitglieder nicht.

Mit manueller Freigabe müssen neue Beitritte einschließlich Einweg-Links bestätigt werden. Offene Anfragen gelten sieben Tage. Nach Annahme genügt die normale Anmeldung. Ein Firebase-Konto kann bereits vor erfolgreichem Ligabeitritt bestehen. Nach falschem Code unter Beitreten dieselben Zugangsdaten erneut verwenden. Die Begrenzung der Beitrittsversuche im Worker gilt für die Liga und begrenzt keine direkten Registrierungen bei Firebase.

### Wertung 2027

Die Mitte des Tagesrings zeigt die Summe aller Sätze. Der Ring und der Streak orientieren sich ab dem 2. Januar am besten einzelnen Satz. Die bisherigen Werte für den 1. Januar und das Warm-up bleiben erhalten.

Die Liga verwendet für alle dieselbe Grenze G = 10 + gerundet(90 × Wochenindex / 51). Der Index beginnt bei 0. Bis G zählt jede Wiederholung einen Punkt, darüber jede weitere Wiederholung je nach Season 0,25 (Jan–Mär), 0,33 (Apr–Jun), 0,50 (Jul–Sep) und 1 (Okt–Dez). Für jede Wertung gilt die Obergrenze von 1,5 × G Punkten pro Tag. Alle Sätze eines Tages werden vor der Berechnung addiert. Die Jahreswertung addiert die exakten Punkte aller vier Seasons. Punkte werden in Hundertsteln aufaddiert und erst bei der Platzierung auf ganze Zahlen abgerundet. Profile und Exporte zeigen die vollen Wiederholungen.

Für den persönlichen Rang zählen die abgerundeten Jahrespunkte plus 20 XP je Kalendertag mit mindestens einem Satz. Der Rang wird bei Korrekturen neu berechnet. Die neun Schwellenwerte stehen in app/Rank.tsx. Das Warm-up zählt weder für die Rangliste noch für XP. Der Kalender verwendet die Zeitzone Europe/Berlin.
