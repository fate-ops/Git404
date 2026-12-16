# Tests und Nachweise

Die Tests trennen die lokale Funktionsprüfung von der Abnahme mit den Cloud-Diensten.

## Reproduzierbarer Ablauf

Im Projektverzeichnis mit Node.js 24 und npm arbeiten. Die erste Installation kopiert Monaco in das lokale Verzeichnis für statische Dateien.

```sh
npm ci
npm run lint
npm run typecheck
npm run test
npm run build
npx playwright install chromium
npm run demo
```

Den Server auf `http://127.0.0.1:3000` laufen lassen. In einem zweiten Terminal `npm run test:e2e` starten. Die Browserprüfungen verlangen die Kennzeichnung als lokale Demo. Optional legt `node scripts/examples.mjs` kleine Beispielprojekte für die Präsentation an.

## Lokale Testfälle

| Bereich | Erwartetes Ergebnis |
| --- | --- |
| Repository und Suche | Gleiche Namen sind erlaubt. Änderungen erscheinen in der Suche. Nach der Löschung ist das Projekt nicht mehr abrufbar. |
| Berechtigungen | Eine zweite Identität darf trotz gleichem Anzeigenamen keine fremden Einstellungen oder Dateien speichern. Die Datenbankrolle authenticated hat keinen Zugriff auf Schlüssel. |
| Versionen | Ein veralteter Branch-Stand löst einen Konflikt aus. Ein früherer Stand bleibt abrufbar. Wiederherstellen erzeugt einen weiteren Commit. |
| Upload und Branch | Ein fremder Upload kann nicht übernommen werden. Dateilöschung in einem Branch lässt main unverändert. Ungültige Pfade, Binärdaten und zu grosse Dateien werden abgelehnt. |
| Fork und ZIP | Nach dem Löschen des Ursprungs bleibt der Fork inklusive Dateien und Verlauf zugänglich. |
| Community | Sterne sind pro Sitzung eindeutig. Antworten verlinken Beiträge. Nur eigene Kommentare lassen sich löschen. |
| Wiederherstellung | Eine zweite Sitzung übernimmt mit Bestätigung das Projekt. Der bisherige Schlüssel funktioniert danach nicht mehr. |
| Moderation | Doppelte offene Meldungen werden zusammengefasst. Ausgeblendete Projekte verschwinden. Eine Aktion erscheint im Protokoll. |

Vitest nutzt eine frische PGlite-Datenbank mit der Kernmigration und der Moderationsfunktion. Die Tests bilden die Benutzerreferenz lokal nach. Playwright prüft mit Chromium unter anderem die Sitzung nach einem Neuladen, Monaco, Dateiupload, Kommentare, Verwaltungsschlüssel und Downloads. Bei 1440 und 390 Pixeln werden Bildschirmaufnahmen unter `.local` gespeichert. Die Prüfungen erfassen auch JavaScript- und Konsolenfehler.

## Ausstehende Cloud-Abnahme

Die folgenden Schritte benötigen ein separates, eingerichtetes Supabase-Projekt. Lokale Tests bestätigen weder die produktive Authentifizierung noch den Storage-Dienst.

1. Alle drei Migrationen in der angegebenen Reihenfolge ausführen. Privaten Bucket, Richtlinien und Beschränkungen prüfen.
2. Die normale Anwendung mit `npm run dev` starten. Vor dem ersten Schreibzugriff darf kein neuer Datensatz in Auth entstehen. Danach Sitzung, Token-Erneuerung und Zugriff nach Browser-Neustart prüfen.
3. Eine kleine Textdatei hochladen. Die Prüfsumme in `git404.objects` und das zugehörige Objekt im privaten Bucket vergleichen. Aus einem zweiten Browser muss der öffentliche Download über die Anwendung möglich sein. Der direkte Bucket-Zugriff muss gesperrt bleiben.
4. Branches, konkurrierende Änderungen, Fork, Eigentumsübertragung und Löschung unter realen Netzwerkbedingungen wiederholen. Bei einem unterbrochenen Upload darf kein unvollständiger Commit sichtbar sein.
5. Die Bereinigung mit entbehrlichen Testdaten prüfen. Eine Datei, die ein Fork verwendet, muss erhalten bleiben.
6. Erst nach Freigabe die Vercel-Bereitstellung ausführen. HTTPS, Umgebungsvariablen, Grössenbeschränkungen und Betrieb nach einem Kaltstart kontrollieren.

Die lokale Prüfung deckt weder alle Browser noch eine Lastprüfung, eine vollständige Barrierefreiheitsprüfung oder ein unabhängiges Sicherheitsaudit ab.
