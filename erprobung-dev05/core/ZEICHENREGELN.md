# Zeichenregeln für Werkzeichnungen

- In Vorder-, Seiten- und Draufsicht werden die Kanten aus derselben Bauteilgeometrie auf die jeweilige Ansicht projiziert. Sichtbare Kanten erscheinen als breite Volllinien. Verdeckte Kanten und Umrisse erscheinen als schmale Strichlinien. Bei deckungsgleichen Linien hat die sichtbare Kontur Vorrang.
- Die Strichlinie kennzeichnet eine verdeckte Kontur. Mittellinien und Schnittverläufe verwenden weiterhin Strichpunktlinien. Maß- und Maßhilfslinien bleiben schmale Volllinien.
- Begrenzungen abgebrochener oder unterbrochener Ansichten und Schnitte werden als schmale, gleichmäßig gewellte Freihandlinien ausgegeben. Die Regel arbeitet in Blattmillimetern und gilt auch in den 1:1-Bohrbildern. Die Schraffur reicht bis an die Wellenlinie.
- Berücksichtigt wird die im Konstruktionsmodell festgelegte Bauteil- und Bohrgeometrie. Schematisch geführte Beschläge und Fräshüllen sind in den zugehörigen Details gekennzeichnet.

## Durchgangsöffnungen im Schnitt

- Eine Durchgangsöffnung bleibt im Schnitt als Freiraum stehen. Die Schraffur endet an den tatsächlichen Schnittkanten. Sichtbare Begrenzungen der Öffnung und der Bohrung werden als breite Volllinien durchgezeichnet. Die Bohrungsachse ist eine schmale Strichpunktlinie.
- Beim Seilkreuz des Leiterregals ist die freigegebene Vorlage verbindlich. Die Durchgangsöffnung erscheint rechteckig, mit geraden seitlichen Begrenzungen. Oberhalb und unterhalb der Öffnung liegt auf beiden Seiten der mittigen Stiftbohrung je eine schraffierte Holzfläche. Die Öse sitzt im freien Abschnitt des Stahlstifts. Der Seilverlauf beginnt an der Öse und führt zum Regalfeld.
- Der Zeichnungsgenerator wendet die Regel bei jeder neu erzeugten Werkzeichnung an. Vor der Freigabe prüfen, dass die Öffnung frei von Holzschraffur ist und ihre sichtbaren Kanten im PDF vollständig erscheinen. Beim schematischen Knotenschnitt bleibt Ø 6 mm ein ausdrücklich gekennzeichnetes Planmaß. Die Öffnungsgröße richtet sich nach der gewählten Öse.

## Blattanordnung

- Der Generator ordnet Ansichten, Bemaßungen und projektbezogene Angaben automatisch auf der kleinsten sinnvollen Anzahl A4-Blätter an. Er prüft mehrere zulässige Maßstäbe und Anordnungen (Ansichten nebeneinander oder mit der Draufsicht darunter). Eine lesbare gemeinsame Seite hat Vorrang vor einem zusätzlichen Blatt für kurze Hinweise oder Montagehöhen; unter den passenden Lösungen wird der größtmögliche Maßstab verwendet.
- Freie Bereiche neben oder unter den Ansichten für zugehörige Angaben nutzen. Ein eigenes Hinweisblatt entsteht erst, wenn diese Bereiche bei lesbarer Schrift und freien Maßlinien ausgeschöpft sind. Reine Angaben, die auf dem Ansichtenblatt Platz haben, dürfen keine zusätzliche Papierseite auslösen.
- Die automatische Anordnung berücksichtigt die tatsächlichen Abmessungen, Beschriftungen und Maßlinien des Projekts. Eine gespeicherte manuelle Blattanordnung hat Vorrang. Beim Öffnen und Export gelten dieselben Zeichenregeln und dieselbe Blattzählung.
- Zusammengehörige Ansichten, Schnitte und Details auf A4 gruppieren, wenn sie bei lesbarer Beschriftung gemeinsam Platz finden. Die Ansichten an den tatsächlich benötigten Zeichnungsraum anpassen. Maßzahlen, Schnittmarken und Beschriftungen brauchen einen freien Rand.
- Ein zusätzliches Blatt ist für Zeichnungen vorgesehen, deren Ansichten, Bemaßungen und Erläuterungen im gemeinsamen Layout zu eng werden. Die Blattzählung folgt der fertigen Anordnung. Vor der Freigabe den vollständigen PDF-Satz prüfen.
- Maßlinien so nahe wie lesbar an die zugehörige Geometrie legen und die Ansichten im verfügbaren Raum möglichst groß darstellen. Angaben aus dem Schriftfeld und aus direkt bemaßten Ansichten nicht in zusätzlichen Textfeldern wiederholen.
- Vor jedem A4-Export die fertigen Blätter im gemeinsamen Layout prüfen. Maßzahlen und Bezeichnungen mit ihren tatsächlich gerenderten Schriftmaßen gegen benachbarte Beschriftungen, Zeichnungskanten und den Blattrand prüfen. Text darf ausweichen, solange die Zuordnung zur Ansicht oder Maßlinie klar bleibt.
- Bleibt ein Blatt zu dicht, eine verfügbare großzügigere Anordnung oder ein Zusatzblatt wählen und die Ausgabe erneut prüfen. Maßstab, Bezugspunkte, Bohrbilder und Kontrollmaße sind von der automatischen Textplatzierung ausgenommen.

## Ansichten und Bemaßung

- Ansichtsname und eigener Maßstab stehen oberhalb der jeweiligen Ansicht, beispielsweise „Vorderansicht · M 1:5“, „Ansicht von rechts · M 1:5“ und „Draufsicht · M 1:5“. Nebeneinander angeordnete Ansichten erhalten bei gleicher Höhenlage eine gemeinsame Beschriftungszeile. Bei der Seitenansicht steht die Lage der Vorderseite unter dem Titel. Die Rahmen- und Ablageansicht von rechts zeigen die Vorderseite rechts. Die Projektion der sichtbaren und verdeckten Geometrie folgt dieser Orientierung.
- Die Maßlinie und ihre Bezugskanten kennzeichnen das Maß. Füllwörter wie „Tiefe“, „Breite“, „Länge“, „tief“, „breit“ und „lang“ entfallen an der Maßzahl. Technische Kennzeichen wie Ø, Radien, Winkel, Toleranzen und notwendige Bezugszeichen bleiben erhalten. Erläuternde Montage- und Bearbeitungshinweise stehen im zugehörigen Textblock.
- Bei kurzen Maßstrecken steht die Maßzahl neben der Strecke mit eindeutigem Bezug. Die Verbindung mit der Maßlinie bleibt erkennbar. Schriftgröße und Maßstab werden dabei beibehalten. Die gemeinsame Layoutprüfung prüft sämtliche A4-PDF-Blätter unabhängig vom Zeichnungstyp.
- Lichte Öffnungen bleiben in der Ansicht frei. Eine Füllung erscheint nur, wenn sie im Modell vorgesehen ist.

## Bearbeitungsdetails und Hinweise

- Bohrbilder bemaßen die Bohrungsmitten von eindeutigen Bezugskanten aus. Fertigungsrelevante Angaben wie Anzahl, Durchmesser und Bohrtiefe gehören zum Bohrbild. Ansichten, Schnitte und Bohrbilder zeigen die für die Bearbeitung benötigte Geometrie. Schematische Darstellungen sind als solche erkennbar.
- Bei der Gehrung mit geraden Rundholzdübeln gehören das bemaßte Bohrbild der Gehrungsfläche und der Blick auf die gedübelte Rahmenecke zur Werkzeichnung. Beide verwenden dieselben Dübelachsen aus dem Projekt. Bei der Einschub-Überplattung gehören Explosionsansicht und Schnitt E–E zum Anschlussdetail.
- Vom Nutzer bestätigte Befestigungshinweise für Ablage und Wand gehören zur Werkzeichnung und zur Bauanleitung. Anschlussgeometrie und Befestigungshinweis bleiben als eigene Angaben lesbar. Längere Angaben umbrechen, ohne den Inhalt abzuschneiden. Rückseitige Aufhänger zeigen belegte Herstellermaße und zum Rahmen abgeleitete Achsmaße. Die vorgeschlagene oder manuell gesetzte Lage und schematische Beschlagdarstellungen sind gekennzeichnet. Bei symmetrischen Aufhängern bemaßt die Rückansicht die Bohrmitten nach der gespeicherten Lage. Die Achsen der Ablageschrauben behalten ihre eigenen Bezugskanten. Bei eindeutig festgelegter Ablageverschraubung zeigt der Schnitt die Schraubenachse und die Verbindung zwischen Fries und Ablage.

## Blattkopf

- Der Projekttitel steht links im Blattkopf, die Blattnummer mit Gesamtzahl rechts. Die gespeicherte Kurzbeschreibung steht, falls vorhanden, links unter dem Projekttitel. Die Fußzeile entfällt. Vorschau und PDF verwenden für alle Werkzeichnungen denselben Blattkopf. Ansichts- und Detailbezeichnungen, Maßstäbe und benötigte Hinweise stehen bei der jeweiligen Darstellung.

## Manuelle Blattanordnung und Ausgabe

- Wo „Blatt anordnen“ verfügbar ist, werden Ansichten, Schnitte und Bohrbilder mitsamt Titel, Maßstab und Bemaßung als zusammenhängende Elemente verschoben. Zugehörige Hinweisblöcke sind gemeinsam verschiebbar. Ein Wechsel auf ein vorhandenes oder zusätzliches A4-Blatt erhält die Zeichnungsmaße und Maßstäbe.
- Vorschau und PDF verwenden dieselbe gespeicherte Blattanordnung. Ein zusätzliches Blatt wird in die Blattzählung einbezogen. Vor der Übernahme und beim PDF-Export prüfen, dass Angaben lesbar bleiben und keinem anderen Element zugeordnet erscheinen.
