# Cloud-Dienste und Verantwortung

## Vercel als Platform as a Service

Bei Platform as a Service (PaaS) liefert das Team Quellcode, Abhängigkeiten und Konfiguration. Die Plattform baut das Projekt und betreibt die Anwendung. Vercel passt zu Next.js, weil dieselbe Bereitstellung statische Dateien und serverseitige Route Handler unterstützt. Das Team braucht für die Schulversion keinen eigenen Webserver zu warten.

Eine Anfrage kann von einer neuen Funktionsinstanz verarbeitet werden. Deshalb liegen Besitzverhältnisse, Versionsdaten und Zeitfenster für Anfragen in PostgreSQL. Eine lokale Variable dient höchstens dazu, Verbindungen während der Laufzeit einer Instanz wiederzuverwenden.

## Supabase als Backend as a Service

Backend as a Service (BaaS) stellt fertige Dienste für typische Backend-Aufgaben bereit. Supabase kombiniert eine relationale PostgreSQL-Datenbank, Authentifizierung und Objektspeicher. Fremdschlüssel und Transaktionen passen zu den voneinander abhängigen Commits, Branches und Dateien. Die Anwendung legt weiterhin selbst fest, wer Änderungen vornehmen darf.

| Aufgabe | Anbieter | Projektteam |
| --- | --- | --- |
| Betrieb | Rechenzentrum, Plattform und verwaltete Dienste | Region, Konfiguration, Updates der App und Überwachung |
| Datenhaltung | PostgreSQL und Objektspeicher bereitstellen | Schema, Migrationen, Aufbewahrung und Wiederherstellung testen |
| Zugriff | Auth-Dienst, TLS und technische Zugriffskontrollen | Schlüssel schützen, Rollen, RLS und Berechtigungen prüfen |
| Inhalte | Infrastruktur für Speicherung und Übertragung | Meldungen bearbeiten, Missbrauch begrenzen und Datenschutz erklären |

## Skalierung und kostenlose Tarife

Der Transaktionspooler verteilt kurzlebige Datenbankanfragen auf vorhandene Verbindungen. Die Anwendung deaktiviert vorbereitete Anweisungen für diesen Pooler. Die Startseite lädt zwölf Projekte pro Seite. Dateien werden einzeln übertragen, unveränderte Inhalte über ihren Hash wiederverwendet. Ein ZIP entsteht im Browser.

Kostenlose Angebote begrenzen unter anderem Speicherplatz, Datenverkehr, Rechenzeit und gleichzeitige Verbindungen. Inaktive Projekte können pausieren. Die verfügbaren Sicherungen hängen vom gewählten Angebot ab. Auch ein kleines Repository kann über viele Versionen zusätzlichen Speicher belegen. Vor einer öffentlichen Freigabe sind die aktuellen [Supabase-Kontingente](https://supabase.com/pricing) und [Vercel-Grenzen](https://vercel.com/docs/functions/limitations) zu prüfen.

Bei Wachstum sollten lange Verläufe und Diskussionen seitenweise geladen, aggregierte Zähler zwischengespeichert und verwaiste Objekte regelmässig abgeglichen werden. Für die Schule genügt der manuelle Wartungsaufruf im [README](../README.md). Dort stehen auch die Einrichtungsschritte für Supabase und Vercel. Die lokale Demo allein belegt keine erfolgreiche Cloud-Bereitstellung.
