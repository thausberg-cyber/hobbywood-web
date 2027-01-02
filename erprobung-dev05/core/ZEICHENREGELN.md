# Zeichenregeln für Werkzeichnungen

## Verbindliche Grundlage

Für alle Werkzeichnungen in dev05 gelten die folgenden Projektregeln. Grundlage ist die vom Projektinhaber bereitgestellte Präsentation *Technische Zeichnungen Holzverarbeitung – Überarbeitung DIN 919*, Sven Quernheim (BK Jülich), 15 Folien, lokal als `DIN919-1.pdf` bezeichnet. SHA-256 der Referenzdatei: `310e6ef86d09fd80bb958aa3836f78cd418d8d7bc7d02e39e4f6516fb564c994`. Die Folien erläutern ausgewählte Änderungen. Für vollständige Normprüfungen gilt der Normvolltext der [DIN 919-1](https://www.dinmedia.de/de/norm/din-919-1/206892969).

| Thema | Verbindliche Projektregel | Folie |
| --- | --- | --- |
| Linienarten | Teilflächen mit besonderer Behandlung mit einer schmalen Strichpunktlinie eingrenzen und die Behandlung angeben. Verdeckte Konturen bleiben schmale Strichlinien. | 4 |
| Schnittunterbrechung | Künstlich verkürzte Bauteilkonturen in Schnitten, Teilansichten und Bohrbildern mit einer schmalen, gewellten Freihandlinie aus der gemeinsamen Zeichenfunktion begrenzen. | 5 |
| Maßlinienenden | Schrägstriche oder Pfeile sind zulässig. Zusammengehörige Maße möglichst mit derselben Endform ausführen. | 6 |
| Maßhilfslinien | An geraden Körperkanten 2 mm in Blattkoordinaten freilassen. Für Rundungen den Bezug an der Rundung führen. Bei einer symmetrischen Halbdarstellung entfällt die Hilfslinie auf der Schnittseite. | 7 |
| Schnittbezeichnungen | Horizontalschnitt bevorzugt A–A, Vertikalschnitt B–B und Frontalschnitt C–C. Weitere Schnitte derselben Richtung mit Index kennzeichnen. Blickrichtung durch Pfeile oder durch die Lage der Schnittbuchstaben erkennbar machen. Verweis und Detail müssen zusammenpassen. | 8 |
| Beschichtete Platten | Bei erfasstem melaminbeschichtetem Plattenwerkstoff das Kürzel MFB vor den Trägerwerkstoff setzen. Fertig aufgebrachte Beschichtungen in der Detailzeichnung nach ihrer erfassten Schichtenfolge darstellen. | 9 |
| Verbundplatten | Mittellage, Decklagen einschließlich ihrer Dicken und Gesamtdicke angeben. Im Schnitt die erfasste Kernart, etwa Schaum oder Wabe, unterscheidbar darstellen. | 10 |
| Hinweislinien | Pfeil am Ziel auf einer Körperkante, Punkt am Ziel in einer Fläche und freies Ende an einer anderen Linie. | 11 |
| Oberflächenbearbeitung | Grundzeichen und Zusatzzeichen nach der erfassten Fertigungsanforderung verwenden. Die Bedeutung der Zeichen bei Bedarf im Normvolltext abgleichen. Rauheit, Verfahren, Zugabe und Rillenrichtung nur aus belegten Projektangaben ergänzen. | 12–13 |
| Verbindungsmittel | Verbaute Verbindungsmittel in relevanten Details darstellen und ihre tatsächliche Art und Abmessung zuordnen. | 14 |

### Anwendung und Prüfung

- Die gemeinsame Zeichnungsvorbereitung in `drawing-standard.js` versieht die Vorschau und den A4-Export mit der Projektgrundlage. `drawing-lines.mjs` stellt Linienarten und Hilfsfunktionen für die Generatoren bereit. Die Maße der Linienstärken und des Kantenabstands gelten auf dem Blatt.
- Beim Erzeugen einer Maßhilfslinie den Bezug im Modell prüfen und die gemeinsame Funktion `extensionLine` mit der passenden Rundungs- oder Symmetriekennzeichnung verwenden. Bei bestehenden Sonderdetails Bezug und Kantenabstand vor der Freigabe am fertigen Blatt kontrollieren.
- Schnittreferenzen, Hinweislinienenden, Oberflächenzeichen, Verbindungsmittel und Materiallagen benötigen fachliche Informationen aus dem Modell. Wo Generatoren diese Merkmale noch individuell behandeln, sind die Regeln in der jeweiligen Darstellung zu prüfen. Aus einem freien Materialnamen keine Schichtenfolge oder Bearbeitungsanforderung ableiten.
- Bei Änderungen an diesen Regeln die betroffenen Varianten einschließlich maßstäblicher Details, beschrifteter Schnitte und gespeicherter freier Anordnungen mit der gemeinsamen A4-Layoutprüfung kontrollieren.

- In Vorder-, Seiten- und Draufsicht werden die Kanten aus derselben Bauteilgeometrie auf die jeweilige Ansicht projiziert. Sichtbare Kanten erscheinen als breite Volllinien. Verdeckte Kanten und Umrisse erscheinen als schmale Strichlinien. Bei deckungsgleichen Linien hat die sichtbare Kontur Vorrang.
- Die Strichlinie kennzeichnet eine verdeckte Kontur. Mittellinien und Schnittverläufe verwenden weiterhin Strichpunktlinien. Maß- und Maßhilfslinien bleiben schmale Volllinien.
- An künstlich verkürzten Bauteilkonturen in Ansichten, Schnitten und 1:1-Bohrbildern endet die Schraffur an derselben schmalen, gewellten Freihandlinie. Der Generator kennzeichnet die konkrete Abbruchkante im Modell der Ansicht. Reale Werkstückenden sowie die Kanten von Durchgangsöffnungen behalten ihre sichtbare Kontur. Die Höhe und Teilung der Welle beziehen sich auf das Blatt.
- Berücksichtigt wird die im Konstruktionsmodell festgelegte Bauteil- und Bohrgeometrie. Schematisch geführte Beschläge und Fräshüllen sind in den zugehörigen Details gekennzeichnet.

## Durchgangsöffnungen im Schnitt

- Eine Durchgangsöffnung bleibt im Schnitt als Freiraum stehen. Die Schraffur endet an den tatsächlichen Schnittkanten. Sichtbare Begrenzungen der Öffnung und der Bohrung werden als breite Volllinien durchgezeichnet. Die Bohrungsachse ist eine schmale Strichpunktlinie.
- Beim Seilkreuz des Leiterregals ist die freigegebene Vorlage verbindlich. Die Durchgangsöffnung erscheint rechteckig, mit geraden seitlichen Begrenzungen. Oberhalb und unterhalb der Öffnung liegt auf beiden Seiten der mittigen Stiftbohrung je eine schraffierte Holzfläche. Die Öse sitzt im freien Abschnitt des Stahlstifts. Der Seilverlauf beginnt an der Öse und führt zum Regalfeld.
- Der Zeichnungsgenerator wendet die Regel bei jeder neu erzeugten Werkzeichnung an. Vor der Freigabe prüfen, dass die Öffnung frei von Holzschraffur ist und ihre sichtbaren Kanten im PDF vollständig erscheinen. Beim schematischen Knotenschnitt bleibt Ø 6 mm ein ausdrücklich gekennzeichnetes Planmaß. Die Öffnungsgröße richtet sich nach der gewählten Öse.

## Blattanordnung

- Der Generator ordnet Ansichten, Bemaßungen und projektbezogene Angaben automatisch auf der kleinsten sinnvollen Anzahl A4-Blätter an. Er prüft mehrere zulässige Maßstäbe und Anordnungen (Ansichten nebeneinander oder mit der Draufsicht darunter). Eine lesbare gemeinsame Seite hat Vorrang vor einem zusätzlichen Blatt für kurze Hinweise oder Montagehöhen; unter den passenden Lösungen wird der größtmögliche Maßstab verwendet.
- Auf automatisch angeordneten A4-Blättern den nutzbaren Freiraum zwischen Titelei und erster Darstellung verringern. Ansichten, Maßlinien und Beschriftungen gemeinsam nach oben rücken, wenn die Blattgrenzen und feste Blattelemente ausreichend Abstand lassen. Gespeicherte manuelle Blattanordnungen haben Vorrang.
- Freie Bereiche neben oder unter den Ansichten für zugehörige Angaben nutzen. Ein eigenes Hinweisblatt entsteht erst, wenn diese Bereiche bei lesbarer Schrift und freien Maßlinien ausgeschöpft sind. Reine Angaben, die auf dem Ansichtenblatt Platz haben, dürfen keine zusätzliche Papierseite auslösen.
- Die automatische Anordnung berücksichtigt die tatsächlichen Abmessungen, Beschriftungen und Maßlinien des Projekts. Eine gespeicherte manuelle Blattanordnung hat Vorrang. Beim Öffnen und Export gelten dieselben Zeichenregeln und dieselbe Blattzählung.
- Zusammengehörige Ansichten, Schnitte und Details auf A4 gruppieren, wenn sie bei lesbarer Beschriftung gemeinsam Platz finden. Die Ansichten an den tatsächlich benötigten Zeichnungsraum anpassen. Maßzahlen, Schnittmarken und Beschriftungen brauchen einen freien Rand.
- Ein zusätzliches Blatt ist für Zeichnungen vorgesehen, deren Ansichten, Bemaßungen und Erläuterungen im gemeinsamen Layout zu eng werden. Die Blattzählung folgt der fertigen Anordnung. Vor der Freigabe den vollständigen PDF-Satz prüfen.
- Maßlinien so nahe wie lesbar an die zugehörige Geometrie legen und die Ansichten im verfügbaren Raum möglichst groß darstellen. Angaben aus dem Schriftfeld und aus direkt bemaßten Ansichten nicht in zusätzlichen Textfeldern wiederholen.
- Vor jedem A4-Export die fertigen Blätter im gemeinsamen Layout prüfen. Maßzahlen und Bezeichnungen mit ihren tatsächlich gerenderten Schriftmaßen gegen benachbarte Beschriftungen, Zeichnungskanten und den Blattrand prüfen. Text darf ausweichen, solange die Zuordnung zur Ansicht oder Maßlinie klar bleibt.
- Jedes Blatt der Vorschau einzeln prüfen. Bei einer Kollision die Maßzahl in der Nähe ihrer Maßlinie auf eine freie Position verschieben. Bei einem verbleibenden Überlappen innerhalb des Blatts Vorschau und PDF ohne Warnhinweis ausgeben. Beschriftungen außerhalb des Blatts vor dem PDF-Export korrigieren.
- Bleibt ein Blatt zu dicht, eine verfügbare großzügigere Anordnung oder ein Zusatzblatt wählen und die Ausgabe erneut prüfen. Maßstab, Bezugspunkte, Bohrbilder und Kontrollmaße sind von der automatischen Textplatzierung ausgenommen.

## Ansichten und Bemaßung

- Werkzeichnungen und ihre Ausschnitte verwenden ausschließlich 1:1, 1:2, 1:5, 1:10, 1:20 und 1:50. Die Geometrie im passenden Maßstab zeichnen. Reicht 1:50 für das vorhandene Blatt nicht aus, die Ansicht aufteilen oder ein größeres Blattformat vorsehen.
- Ansichtsname und eigener Maßstab stehen oberhalb der jeweiligen Ansicht, beispielsweise „Vorderansicht · M 1:5“, „Ansicht von rechts · M 1:5“ und „Draufsicht · M 1:5“. Nebeneinander angeordnete Ansichten erhalten bei gleicher Höhenlage eine gemeinsame Beschriftungszeile. Bei der Seitenansicht steht die Lage der Vorderseite unter dem Titel. Die Rahmen- und Ablageansicht von rechts zeigen die Vorderseite rechts. Die Projektion der sichtbaren und verdeckten Geometrie folgt dieser Orientierung.
- Die Maßlinie und ihre Bezugskanten kennzeichnen das Maß. Füllwörter wie „Tiefe“, „Breite“, „Länge“, „tief“, „breit“ und „lang“ entfallen an der Maßzahl. Technische Kennzeichen wie Ø, Radien, Winkel, Toleranzen und notwendige Bezugszeichen bleiben erhalten. Erläuternde Montage- und Bearbeitungshinweise stehen im zugehörigen Textblock.
- Bei kurzen Maßstrecken steht die Maßzahl neben der Strecke mit eindeutigem Bezug. Die Verbindung mit der Maßlinie bleibt erkennbar. Schriftgröße und Maßstab werden dabei beibehalten. Die gemeinsame Layoutprüfung prüft sämtliche A4-PDF-Blätter unabhängig vom Zeichnungstyp.
- Lichte Öffnungen bleiben in der Ansicht frei. Eine Füllung erscheint nur, wenn sie im Modell vorgesehen ist.
- Die Höhe von Gestellstegen wird von der Standfläche des fertigen Gestells aus gemessen. Maßpunkt ist beim Rundsteg die Achse, beim rechteckigen Steg die Stegunterkante. Eine Änderung der Nutleistenhöhe verändert dieses Höhenmaß nicht.

## Bearbeitungsdetails und Hinweise

- Bohrbilder bemaßen die Bohrungsmitten von eindeutigen Bezugskanten aus. Fertigungsrelevante Angaben wie Anzahl, Durchmesser und Bohrtiefe gehören zum Bohrbild. Ansichten, Schnitte und Bohrbilder zeigen die für die Bearbeitung benötigte Geometrie. Schematische Darstellungen sind als solche erkennbar.
- Bei der Gehrung mit geraden Rundholzdübeln gehören das bemaßte Bohrbild der Gehrungsfläche und der Blick auf die gedübelte Rahmenecke zur Werkzeichnung. Beide verwenden dieselben Dübelachsen aus dem Projekt. Bei der Einschub-Überplattung gehören Explosionsansicht und Vertikalschnitt B1–B1 zum Anschlussdetail.
- Vom Nutzer bestätigte Befestigungshinweise für Ablage und Wand gehören zur Werkzeichnung und zur Bauanleitung. Anschlussgeometrie und Befestigungshinweis bleiben als eigene Angaben lesbar. Längere Angaben umbrechen, ohne den Inhalt abzuschneiden. Rückseitige Aufhänger zeigen belegte Herstellermaße und zum Rahmen abgeleitete Achsmaße. Die vorgeschlagene oder manuell gesetzte Lage und schematische Beschlagdarstellungen sind gekennzeichnet. Bei symmetrischen Aufhängern bemaßt die Rückansicht die Bohrmitten nach der gespeicherten Lage. Die Achsen der Ablageschrauben behalten ihre eigenen Bezugskanten. Bei eindeutig festgelegter Ablageverschraubung zeigt der Schnitt die Schraubenachse und die Verbindung zwischen Fries und Ablage.

## Blattkopf

- Der Projekttitel steht links im Blattkopf, die App-Version und die Blattnummer mit Gesamtzahl rechts. Kurzbeschreibung und Konstruktionsstand stehen links unter dem Projekttitel. Die Werkzeichnung leitet automatisch erzeugte Kurztexte beim Rendern aus den aktuellen Konstruktionsdaten ab. Eigene Beschreibungen werden als Freitext übernommen. Die Standnummer stammt aus der Revision der dargestellten Konstruktion. Ein unnummerierter Entwurf erhält keine Standnummer aus einer älteren Revision. Die Fußzeile entfällt. Vorschau und PDF verwenden für alle Werkzeichnungen denselben Blattkopf. Ansichts- und Detailbezeichnungen, Maßstäbe und benötigte Hinweise stehen bei der jeweiligen Darstellung.

## Manuelle Blattanordnung und Ausgabe

- Wo „Blatt anordnen“ verfügbar ist, werden Ansichten, Schnitte und Bohrbilder mitsamt Titel, Maßstab und Bemaßung als zusammenhängende Elemente verschoben. Zugehörige Hinweisblöcke sind gemeinsam verschiebbar. Ein Wechsel auf ein vorhandenes oder zusätzliches A4-Blatt erhält die Zeichnungsmaße und Maßstäbe.
- Das Entfernen eines Zeichnungselements schließt seine Bemaßung ein. Die gespeicherte Auswahl gilt in der Vorschau und im PDF. Entfernte Elemente lassen sich unter „Blatt anordnen“ wieder anzeigen.
- Zuschnittlisten stehen im eigenen Reiter. Werkzeichnungen und A4-PDFs enthalten Ansichten, Schnitte und die zur Fertigung nötigen Maße und Bearbeitungshinweise.
- Eigenständige Hinweisfelder und Tabellen als getrennte, verschiebbare Textfelder kennzeichnen. Mehrzeilige Hinweise und Tabellen als inhaltliche Einheit zusammenhalten. Maßlinien, Maßzahlen und Ansichtsbezeichnungen bleiben mit der zugehörigen Ansicht verbunden.
- Vorschau und PDF verwenden dieselbe gespeicherte Blattanordnung. Ein zusätzliches Blatt wird in die Blattzählung einbezogen. Vor der Übernahme und beim PDF-Export prüfen, dass Angaben lesbar bleiben und keinem anderen Element zugeordnet erscheinen.
