# Relationale Datenbank

Die SQL-Migrationen liegen in [supabase/migrations](../supabase/migrations). Das Schema `git404` trennt Anwendungsdaten von der öffentlichen API. Die interne Benutzerkennung stammt aus `auth.users`. Eine fortlaufende Repository-Nummer erlaubt doppelte Projektnamen. Lücken sind durch gelöschte Einträge, Sequenz-Caches oder abgebrochene Transaktionen möglich.

## Beziehungen

```mermaid
erDiagram
    USERS ||--o{ REPOSITORIES : verwaltet
    USERS ||--o{ STARS : vergibt
    USERS ||--o{ STAGING : reserviert
    USERS o|--o{ COMMENTS : schreibt
    USERS o|--o{ REPORTS : meldet
    REPOSITORIES o|--o{ REPOSITORIES : Ursprung
    REPOSITORIES ||--o| RECOVERY_KEYS : sichert
    REPOSITORIES ||--o{ REPOSITORY_TAGS : beschreibt
    REPOSITORIES ||--o{ STARS : bekommt
    REPOSITORIES ||--|{ BRANCHES : hat
    BRANCHES }o--|| COMMITS : zeigt_auf
    COMMITS o|--o{ COMMITS : Vorgänger
    COMMITS ||--o{ FILES : umfasst
    OBJECTS ||--o{ FILES : liefert
    OBJECTS ||--o{ STAGING : reserviert
    REPOSITORIES ||--o{ DISCUSSIONS : enthält
    DISCUSSIONS ||--o{ COMMENTS : enthält
    REPOSITORIES o|--o{ REPORTS : betrifft
    REPORTS ||--o{ MODERATION_ACTIONS : dokumentiert
    REPOSITORIES {
        int id PK
        uuid owner_id FK
        int origin FK
        text name
        text author
        boolean hidden
    }
    BRANCHES {
        int repo PK,FK
        text name PK
        uuid head FK
    }
    COMMITS {
        uuid id PK
        uuid parent FK
        text message
        text author
        timestamptz created
    }
    FILES {
        uuid snapshot PK,FK
        text path PK
        text hash FK
        uuid changed FK
    }
    OBJECTS {
        text hash PK
        int bytes
    }
    STARS {
        int repo PK,FK
        uuid actor PK,FK
    }
```

Ein Branch verweist auf genau einen Commit. Mehrere Branches oder Forks dürfen denselben Stand verwenden. Die Kombination aus Version und Pfad ist in `files` eindeutig. `changed` bezeichnet die letzte Änderung an diesem Pfad. Ein gleicher Inhalt benötigt dank des SHA-256-Schlüssels nur ein Speicherobjekt. Für Tags genügt eine Zuordnung aus Repository und Tag, da der Tag keine weiteren Attribute hat.

## CRUD am Beispiel eines Projekts

| Vorgang | Umsetzung |
| --- | --- |
| Create | `INSERT` erstellt Repository, Tags, ersten Commit und Branch in einer Transaktion. |
| Read | `SELECT` liefert sichtbare Projekte mit Zählern. Eine rekursive Abfrage verfolgt die Vorgänger eines Branches. |
| Update | `UPDATE` ändert Einstellungen. Bei Dateiänderungen entstehen neue Datensätze und nur die Branch-Referenz wandert weiter. |
| Delete | `DELETE` entfernt das Projekt. Abhängige Branches, Sterne und Diskussionen fallen über Fremdschlüssel weg. Bei Forks wird `origin` auf NULL gesetzt. |

Die Tabelle `limits` enthält unabhängige Zeitfenster für Anfragen. `staging` erlaubt einen Upload nur für die passende Kombination aus Sitzung, Hash und Pfad. Nach zwei Stunden verfällt diese Freigabe. Ungenutzte Inhalte werden über einen separaten Wartungslauf entfernt. Der Primärschlüssel von `stars` verhindert doppelte Sterne derselben Sitzung. Die Anzahl der Sterne sagt nichts über die Zahl unterschiedlicher Menschen aus.

Indizes unterstützen die Suche nach Eigentum, Branches, Tags und Dateiinhalten über ihren Hash. Volltextindizes decken Metadaten und Kommentare ab. Teilstrings und die dynamische Rangliste können bei grossen Datenmengen zusätzliche Scans auslösen.
