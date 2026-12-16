# Sicherheit und anonyme Identität

Lesen ist ohne Konto möglich. Erst eine schreibende Aktion löst eine anonyme Anmeldung aus. Supabase stellt ein Zugriffstoken und eine erneuerbare Sitzung bereit. Der Anzeigename bleibt eine frei wählbare Beschriftung mit höchstens 32 Zeichen. Eine leere Eingabe ergibt «Anonymous».

```mermaid
sequenceDiagram
    participant B as Browser
    participant A as Supabase Auth
    participant N as Next.js
    participant D as PostgreSQL
    B->>N: Öffentliche Projekte lesen
    N-->>B: Öffentliche Daten
    opt Erste Änderung ohne Sitzung
        B->>A: signInAnonymously
        A-->>B: Sitzung lokal speichern
    end
    B->>N: Änderung mit Zugriffstoken
    N->>A: getUser mit Token
    A-->>N: Verifizierte interne Kennung
    N->>D: Kennung mit Eigentum vergleichen
    alt Berechtigt
        D-->>N: Änderung bestätigt
        N-->>B: Öffentliche Antwort
    else Kein Zugriff
        N-->>B: HTTP 403
    end
```

## Zugriff und Row Level Security

Row Level Security (RLS) prüft in PostgreSQL, welche Zeilen eine Rolle lesen oder verändern darf. Alle Anwendungstabellen im Schema `git404` haben RLS aktiviert. Restriktive Richtlinien sperren direkte Zugriffe durch `anon` und `authenticated`. Dies gilt auch für anonyme Supabase-Sitzungen mit der Rolle `authenticated`. Zusätzlich fehlen diesen Rollen die Schema- und Tabellenrechte. Eine eigene Richtlinie schützt den privaten Bucket.

Die vertrauenswürdige Serververbindung besitzt weitergehende Rechte. Deshalb muss der Server bei jeder Aktion das Token, die Eigentümerschaft und das Ziel prüfen. Ein ausgeblendeter Knopf allein schützt keine Daten. In der Antwort erhält der Browser beispielsweise ein Ja oder Nein zur Frage, ob er das Projekt verwalten darf. Die interne Kennung des Eigentümers bleibt beim Server.

## Verwaltungsschlüssel

Der Server erzeugt 32 kryptografisch zufällige Bytes und liefert den Schlüssel einmalig aus. PostgreSQL speichert nur dessen SHA-256-Prüfsumme. Die hohe Entropie unterscheidet diesen Schlüssel von einem frei gewählten Passwort. Bei einer Übertragung werden die Prüfsummen zeitkonstant verglichen, das Eigentum übertragen und der Schlüssel in derselben Transaktion ersetzt. Der alte Schlüssel verliert seine Gültigkeit. Die Anfrage verwendet einen POST-Body. Schlüssel gehören weder in URLs noch in Protokolle.

Die Anwendung begrenzt Versuche pro Repository und Netzwerkadresse in PostgreSQL. Ein Browserwechsel ohne Schlüssel kann den dauerhaften Verlust der Verwaltungsrechte bedeuten. Wer den Schlüssel erhält, kann die Verwaltung übernehmen. Deshalb empfiehlt sich ein Passwortmanager.

Wer den Schlüssel verliert und im ursprünglichen Browser noch Verwaltungsrechte hat, kann unter **Settings → Replace management key** einen Ersatz anfordern. Die Bestätigung macht den alten Schlüssel ungültig. Die Eigentümerschaft bleibt unverändert.

## Öffentliche Inhalte

- Zod prüft Eingaben. Pfade werden auf unzulässige Segmente, reservierte Namen, Konflikte und Dateitypen geprüft. Die Serverlogik kontrolliert Dateigrössen und Upload-Freigaben.
- SQL-Werte werden als Parameter übergeben. Sortierspalten stammen aus einer festen Liste.
- Markdown unterdrückt eingebettetes HTML und externe Bilder. Hochgeladene HTML-Dateien bleiben Quelltext. Binäre Programme und Archive sind ausgeschlossen. Auch erlaubte Quellen können gefährliche Anweisungen enthalten.
- Eine Meldung erzeugt einen Eintrag in `reports`. Berechtigte Personen prüfen Meldungen im geschützten SQL Editor und verwenden `git404.moderate`. Beim Sperren einer Datei wird das gesamte betroffene Repository ausgeblendet. Bestehende Forks müssen separat geprüft werden.
- Vor öffentlichem Betrieb sind unter anderem Mehrfaktor-Anmeldung für die Administration, ein Verfahren für Löschanträge, Überwachung, Schutz gegen automatisierte Anmeldungen und ein getestetes Sicherungskonzept erforderlich.

Anonym bedeutet hier, dass die Plattform kein öffentliches Profil verlangt. Verbindungsdaten, Protokolle, bereits heruntergeladene Kopien und frühere Versionen können erhalten bleiben. Auch ein gelöschtes Geheimnis muss sofort beim jeweiligen Anbieter ersetzt werden.
