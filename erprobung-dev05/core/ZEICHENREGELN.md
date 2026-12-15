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
- Die Auswahl erfolgt aus den tatsächlichen Abmessungen, Beschriftungen und Maßlinien des jeweiligen Projekts bei jedem Export neu. Es gibt dafür keine vom Anwender einzustellende Blattaufteilung. Auch gespeicherte Baugruppen werden bei erneutem Öffnen nach denselben Regeln gesetzt.
- Zusammengehörige Ansichten, Schnitte und Details auf A4 gruppieren, wenn sie bei lesbarer Beschriftung gemeinsam Platz finden. Die Ansichten an den tatsächlich benötigten Zeichnungsraum anpassen. Maßzahlen, Schnittmarken und Beschriftungen brauchen einen freien Rand.
- Ein zusätzliches Blatt ist für Zeichnungen vorgesehen, deren Ansichten, Bemaßungen und Erläuterungen im gemeinsamen Layout zu eng werden. Die Blattzählung folgt der fertigen Anordnung. Vor der Freigabe den vollständigen PDF-Satz prüfen.
- Maßlinien so nahe wie lesbar an die zugehörige Geometrie legen und die Ansichten im verfügbaren Raum möglichst groß darstellen. Angaben aus dem Schriftfeld und aus direkt bemaßten Ansichten nicht in zusätzlichen Textfeldern wiederholen.
- Vor jedem A4-Export die fertigen Blätter im gemeinsamen Layout prüfen. Maßzahlen und Bezeichnungen mit ihren tatsächlich gerenderten Schriftmaßen gegen benachbarte Beschriftungen, Zeichnungskanten und den Blattrand prüfen. Text darf ausweichen, solange die Zuordnung zur Ansicht oder Maßlinie klar bleibt.
- Bleibt ein Blatt zu dicht, eine verfügbare großzügigere Anordnung oder ein Zusatzblatt wählen und die Ausgabe erneut prüfen. Maßstab, Bezugspunkte, Bohrbilder und Kontrollmaße sind von der automatischen Textplatzierung ausgenommen.
