# Architektur und Datenfluss

Next.js bündelt Seiten, React-Komponenten und HTTP-Endpunkte in einem TypeScript-Projekt. Der App Router wertet dynamische Pfade wie `/r/7/blob/src/main.ts` aus. Die Navigation und die statischen Informationen lassen sich unabhängig von einer Sitzung ausliefern. Interaktive Komponenten verwalten den Editor, Formulare und die Datenabfragen. Monaco wird erst beim Bearbeiten geladen.

## Systemübersicht

```mermaid
flowchart LR
    U[Browser mit React] -->|HTTPS| N[Next.js auf Vercel]
    U -->|Anonyme Sitzung| A[Supabase Auth]
    N -->|Token prüfen| A
    N -->|SQL über Pooler| P[(Supabase PostgreSQL)]
    N -->|Datei mit SHA-256 als Pfad| S[Privater Supabase Storage]
    M[Autorisierte Administration] -->|SQL Editor| P
```

Der Browser schickt JSON oder einzelne Dateien an `POST /api`. Bei einer vorhandenen Sitzung sendet er das Zugriffstoken im Authorization-Header. Der Server prüft Eingaben mit Zod und verwendet parametrisierte SQL-Abfragen. Die Antwort enthält nur die benötigten öffentlichen Felder und Angaben wie `owned`. Für Dateien liefert der Server die Bytes als Download.

## Repository erstellen

```mermaid
sequenceDiagram
    actor P as Person
    participant B as Browser
    participant N as Next.js
    participant A as Supabase Auth
    participant D as PostgreSQL
    participant S as Storage
    P->>B: Name, Dateien und Nachricht eingeben
    B->>A: Falls nötig anonyme Sitzung starten
    A-->>B: Sitzung
    loop Pro Datei
        B->>N: Datei, Pfad und Token
        N->>A: Identität prüfen
        N->>N: Typ, Grösse und Pfad prüfen
        opt Neuer Inhalt
            N->>S: Bytes unter SHA-256 speichern
        end
        N->>D: Zeitlich begrenzte Upload-Freigabe
    end
    B->>N: Repository und Dateiliste anlegen
    N->>D: Transaktion für Repository, Commit, main und Schlüssel-Hash
    D-->>N: Bestätigung mit Nummer
    N-->>B: Nummer und einmaliger Verwaltungsschlüssel
```

## Commit speichern

```mermaid
sequenceDiagram
    participant B as Browser
    participant N as Next.js
    participant D as PostgreSQL
    B->>N: Geänderte Dateien bereitstellen
    B->>N: Dateiliste und erwartete Version senden
    N->>D: Repository sperren und Eigentum prüfen
    alt Branch wurde inzwischen verändert
        D-->>N: Aktuelle Version weicht ab
        N-->>B: Konflikt 409, neu laden
    else Stand stimmt überein
        N->>D: Commit mit Vorgänger anlegen
        N->>D: Alte Inhalte referenzieren und Uploads prüfen
        N->>D: Gesamtgrösse prüfen und Branch verschieben
        D-->>N: Transaktion abgeschlossen
        N-->>B: Neue Version verfügbar
    end
```

Ein Abbruch verwirft die Datenbankänderungen der laufenden Transaktion. Bereits hochgeladene Objekte können zurückbleiben. Der Wartungslauf entfernt nicht mehr referenzierte Daten später. Der Dateispeicher einer Vercel-Funktion wird für publizierte Projekte nie als dauerhafte Ablage benötigt.

Für einen späteren Eigenbetrieb lassen sich die Adapter in `src/services/db.ts` und `src/services/storage.ts` ersetzen. Ein Export in native Git-Objekte müsste insbesondere die Reihenfolge der Vorgänger und die Dateipfade übernehmen.
