# Werkzeichnungen für dev05

Bei jeder Änderung am Zeichnungsgenerator und für jede neue Werkzeichnung gelten die verbindlichen [Zeichenregeln](core/ZEICHENREGELN.md).

Schnittkanten, Schraffuren und Freiräume im Generator abbilden. Für Durchgangsöffnungen und das Seilkreuz die Vorgaben zum Knotenschnitt aus dem Regelwerk übernehmen und die Ausgabe vor der Freigabe am PDF prüfen.

Jeder neue oder geänderte Werkzeichnungsgenerator setzt die Ansichts- und Bemaßungsregeln in seiner Geometrie um. Für jeden A4-PDF-Export ist die gemeinsame Layoutprüfung in `core/drawing-sheet-layout.mjs` zu verwenden. Gespeicherte manuelle Blattanordnungen und Maßstäbe bei der Prüfung berücksichtigen.
