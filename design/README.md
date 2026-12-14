# StockAnalyzer Pro im Browser

[StockAnalyzer-Pro.html](./StockAnalyzer-Pro.html) mit **Download raw file** herunterladen und im Browser öffnen. Die eine Datei funktioniert offline. Kurse, Tageswerte und Verläufe in dieser Vorschau sind simuliert. Sie liest keine gespeicherten Bestände aus.

| Ansicht | Zum Ausprobieren |
| --- | --- |
| **Parkett** | ASML auswählen und oben den runden Pfeil drücken. Der Beispielkurs wechselt zwischen 999,98 und 1.000,04 USD. Mit „Ziffernwechsel“ lassen sich klassisches, schnelles und statisches Verhalten vergleichen. |
| **Fokus** | Einen Zeitraum auswählen und zwischen Kerzen und Linie wechseln. Den Chart mit der Maus oder über Tab und die Pfeiltasten lesen. Pos1 und Ende springen an die Ränder. Escape blendet die Markierung aus. |
| **Journal** | Die größten Bewegungen in der Tagesbilanz auswählen. Die Zahlen beziehen sich auf die gefilterte Liste. Fehlende Tagesveränderungen zählen in keine der drei Gruppen. |

Mit Pause stoppst du die automatische Aktualisierung der Beispiele. Der runde Pfeil bleibt aktiv. Bei reduzierter Bewegung im Betriebssystem klappen die Ziffern nicht um. Die Adresszusätze `#parkett`, `#fokus` und `#journal` öffnen die jeweilige Ansicht der heruntergeladenen Datei direkt.

## In der App

Im Projektverzeichnis die Abhängigkeiten mit `npm ci` installieren. `npm run dev` startet Kursserver und Oberfläche. Danach [Kurstafel öffnen](http://127.0.0.1:5173/kurstafel) oder im Menü **Kurstafel** wählen. Die zuletzt benutzte Ansicht wird lokal gespeichert. Das bestehende Dashboard bleibt erreichbar.

Die App nutzt die eigene Watchlist und vier Vergleichsindizes. Die Kurstafel zeigt Wertpapiere in der Handelswährung, britische Pence in Pfund und Indizes in Punkten. Bei unvollständigen Kerzendaten zeigt „Fokus“ eine Schlusskurslinie. Unter **Einstellungen → Klassische Anzeigetafel** lassen sich die Klappziffern zusätzlich für Ticker und Detailkurs einschalten.

## Entwicklung und Prüfung

| Befehl | Zweck |
| --- | --- |
| `npm test` | Tests einschließlich der React-Ansichten in beiden Sprachen |
| `npm run typecheck` | TypeScript für Oberfläche, Server und Electron |
| `npm run build` | Produktionsbuild der Weboberfläche |
| `npm run design:check` | Gemeinsame Darstellung und Stile mit der Browserdatei vergleichen |
| `npm run design:sync` | Markierte Blöcke der Browserdatei aus den App-Quellen neu erzeugen |
| `npm run design:browser` | Offline-Datei in Electron mit sechs Fenstergrößen von 320 bis 1440 Pixeln prüfen |
| `npm run design:browser -- --screenshots` | Zusätzlich für jede Größe und Ansicht ein PNG in einen neuen temporären Ordner schreiben. Der Pfad erscheint im Terminal. |

Die Browserprüfung benötigt eine grafische Sitzung. Sie prüft u. a. horizontales Überlaufen, Ziffernwechsel, Filter, Tastatursteuerung, Charttyp und Detaildialog. Für eine Sichtprüfung besonders auf lange Kurse, die Lesbarkeit der Achsen, den Übergang über 1.000 und die Windows-Anzeigeskalierung achten.

Die Beispieldaten und die kleine DOM-Anbindung stehen direkt in der HTML-Datei außerhalb der markierten Blöcke. Der Abgleich verwendet das im Projekt vorhandene TypeScript und benötigt keine zusätzlichen Pakete.
