# Git404 im Modul 346

Git404 ist eine öffentliche Plattform für Quellcode. Eine Schülerin kann ein kleines Python-Programm veröffentlichen, ohne ein Profil anzulegen. Ein Mitschüler kann den Stand als Fork übernehmen, eine eigene Version speichern und im ursprünglichen Projekt eine Frage stellen. Beide dürfen denselben Anzeigenamen wählen. Das System prüft die Berechtigungen über eine interne Sitzungsidentität.

## Lernziele

Das Projekt verbindet eine Weboberfläche mit zwei Cloud-Diensten. Vercel stellt die Next.js-Anwendung bereit. Supabase übernimmt PostgreSQL, die anonyme Anmeldung und den Objektspeicher. Die Trennung lässt sich anhand eines Uploads zeigen. Der Browser sendet die Datei an eine Serverfunktion. Der Inhalt landet im Objektspeicher, während die Datenbank den Pfad, den Inhaltsschlüssel und die Version verknüpft.

## Vorschlag für die Präsentation

1. Mit `npm run demo` die lokale Anwendung starten. Den Unterschied zur Cloud-Ausführung ausdrücklich erwähnen.
2. Eine öffentliche Ablage mit README und einer eigenen Datei erstellen. Den Verwaltungsschlüssel ausserhalb der Präsentation sichern.
3. Eine Datei ändern und im Vergleich die hinzugefügten und entfernten Zeilen zeigen. Eine alte Version wiederherstellen und den neuen Commit prüfen.
4. In einem getrennten Browserfenster mit eigenem Profil die Ablage öffnen. Derselbe Anzeigename gibt dort keine Verwaltungsrechte. Einen Fork anlegen und unabhängig bearbeiten.
5. Einen Kommentar mit `>>` und der Beitragsnummer zitieren. Danach die Datenbankbeziehungen erklären.

## Abgrenzung

Die erste Version speichert vollständige Dateilisten mit gemeinsam genutzten Inhalten. Ein Commit hat höchstens einen Vorgänger. Die Anwendung unterstützt weder Zusammenführungen noch das Git-Protokoll. Alle veröffentlichten Dateien und früheren Versionen sind grundsätzlich öffentlich. Für persönliche Daten und Geheimnisse ist dieses Projekt ungeeignet.

Weitere Unterlagen behandeln [Architektur](ARCHITEKTUR.md), [Datenbank](DATENBANK.md), [Cloud](CLOUD.md), [Sicherheit](SICHERHEIT.md) und [Tests](TESTING.md).
