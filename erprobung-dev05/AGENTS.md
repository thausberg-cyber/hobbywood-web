# Werkzeichnungen für dev05

Bei jeder Änderung am Zeichnungsgenerator und für jede neue Werkzeichnung gelten die verbindlichen [Zeichenregeln](core/ZEICHENREGELN.md).

Schnittkanten, Schraffuren und Freiräume im Generator abbilden. Für Durchgangsöffnungen und das Seilkreuz die Vorgaben zum Knotenschnitt aus dem Regelwerk übernehmen und die Ausgabe vor der Freigabe am PDF prüfen.

Jeder neue oder geänderte Werkzeichnungsgenerator setzt die Ansichts- und Bemaßungsregeln in seiner Geometrie um. Für jeden A4-PDF-Export ist die gemeinsame Layoutprüfung in `core/drawing-sheet-layout.mjs` zu verwenden. Gespeicherte manuelle Blattanordnungen und Maßstäbe bei der Prüfung berücksichtigen.

Die in [Abschnitt „Verbindliche Grundlage“](core/ZEICHENREGELN.md#verbindliche-grundlage) festgehaltenen Vorgaben gelten für sämtliche Werkzeichnungen, auch für Detailblätter, Bohrbilder und Baugruppen. Neue oder überarbeitete Geometrie verwendet die gemeinsamen Zeichenfunktionen in `core/drawing-lines.mjs`. Für nicht automatisch prüfbare Regeln ein repräsentatives A4-PDF prüfen.

## Sichtbare Versionsnummer

Die veröffentlichte dev05-Fassung hat eine dreistellige Detailschritt-Nummer. Sie beginnt mit `0.10.0-dev05.001`. Bei der nächsten Veröffentlichung in dieser Entwicklungslinie die Nummer im Attribut `data-app-version` des HTML-Wurzelelements um eins erhöhen. Die Nummer gilt für den gesamten veröffentlichten App-Stand. Datenbanknamen und Dateiformate sind davon unabhängig.
