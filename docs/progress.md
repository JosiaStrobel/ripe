# Fortschritt

_Aktueller Stand, kurz gehalten. Details erledigter Schritte und ältere Notizen stehen in `docs/history.md`._

## Überblick

- [x] Grundgerüst aus Preset, Konzept ausgearbeitet
- [x] Etappe 1: Parser (`src/parser/`)
- [x] Etappe 2: Dringlichkeit (`urgency.ts`)
- [x] Etappe 3: Übersicht (Raster nach Farben gruppiert, ausgeblendete Aufgaben, Farbverlauf-Einstellung)
- [x] Etappe 4: Eingabe-Dialog und Schnellerfassung (Farbvorschau, Vorlauf/Puffer als Datum, Tablett-Bedienung)
- [x] Aufgaben-Menü: Erledigt, Überspringen, Pausieren, Notiz anlegen/verknüpfen (optional MOC Tree), Rückgängig
- [x] Etappe 7 (vorgezogen): Matrix wichtig/dringend, umschaltbar, Blöcke auf Raster
- [x] Testwerkzeug Zeitregler
- [x] Etappe 6: Einkaufsliste (Planen/Einkaufen, Sortiermodus für Kategorien)
- [x] Formatdatei für KI-Werkzeuge (`format.md`)
- [x] Blöcke ohne Haken: Tippen = Menü, lang drücken = erledigt (Füllung + Zerspringen)
- [x] Startstufe pro Aufgabe (`start-level:: 1–4`), auch in Matrix-Position
- [ ] Etappe 5: Logs für wiederkehrende Aufgaben
- [x] Feldnamen auf Englisch (Konzept 4.8), im echten Vault umgestellt (Ripe 0.2.0)

## Nächste Schritte

1. Startstufe in Obsidian und auf dem Tablet prüfen (Dialog mit 3 Auswahlfeldern auf dem Handy lesbar?).
2. Migrationsmodul entfernen (`src/migration/english_fields.ts`, Befehl `migrate-english-fields`), sobald klar ist, dass kein Gerät mehr deutsche Zeilen hat.
3. Etappe 5 (Logs); Rückgängig muss dann auch den Log-Eintrag entfernen.

## Offene Punkte und Ideen

- [ ] Weitere Anzeigeformen der Übersicht zur Auswahl (Wunsch, später)
- [ ] Farbstufen fest auf 4 (`URGENCY_LEVELS`); stufenlose Darstellung als Einstellung kommt später.

## Bekannte Probleme

- Symbolnamen unterscheiden sich zwischen Obsidian-Versionen (z. B. `grid-2x2` fehlt): Kandidatenliste mit `getIcon()` prüfen (`pick_icon` in `overview_view.ts`).
- Klicks nur über `addEventListener('click')`, nicht `onClickEvent` (reagiert auch auf Rechtsklick via `auxclick`).

## Notizen zur letzten Sitzung (2026-12-04, Abend)

- 8c erledigt: Ripe 0.2.0 in den echten Vault kopiert, Befehl hat 20 Stellen umgestellt (19 Todo-Zeilen, `category-order`), `git diff` geprüft, Plugin und Daten in einem Commit gepusht. Tablet und Handy: gepullt, Ripe 0.2.0 läuft.
- Skill `josias-notes` angepasst (englische Feldnamen), als ZIP in claude.ai hochgeladen.
- Plugin-Dateien liegen im echten Vault im Git-Repo: Tablet und Handy bekommen Plugin und Daten mit demselben Pull.

## Notizen zur Sitzung davor (2026-12-04)

- Umstellung auf englische Feldnamen abgestimmt (Konzept 4.8).
- 8a gebaut: Befehl `migrate-english-fields` mit reiner Tabelle und Tests (`src/migration/`), dazu `format_schedule` für englische Kalenderregeln; am Desktop getestet.
- 8b gebaut: Ripe liest und schreibt nur noch englische Feldnamen. Der Ausweichname `faellig` entfällt, Kalenderregeln werden englisch gespeichert, `format.md`, Hilfetexte und Konzept sind angepasst; am Desktop getestet.
- `Todos.md` im Test-Vault hat drei neue Zeilen unter „Umstellungsfälle“ (doppelter Name, unklare Regel, Kürzel-Regel).

## Notizen zur Sitzung davor (2026-11-19)

- Fix: Nach Lang-Drücken öffnete der nachgerutschte Block sein Menü; auf Android getestet, funktioniert (Details in `history.md`).
- Matrix auf dem Handy: Platz unten zum Weiterscrollen.
- Startstufe eingebaut (Konzept 3.1); Test in Obsidian/Android noch nicht bestätigt.
