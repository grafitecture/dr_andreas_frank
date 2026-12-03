# Website Dr. Andreas Frank, Steuerberater – Mannheim-Käfertal

Statische Website (HTML/CSS/JS, keine Abhängigkeiten) für das Hosting auf **Vercel**.
Konzept: „Die etwas andere Website für einen Steuerberater“ – Buchhaltungszeichen als Gestaltungsmittel.
Signatur ist die **doppelte Unterstreichung** (in der Buchhaltung: die Endsumme).

## Seiten

| Datei | URL auf Vercel | Inhalt |
|---|---|---|
| `index.html` | `/` | Startseite: Headline „Belege, Fristen, Fragen? Wir sorgen für Ruhe.“, Leistungsbereich „Alles, was zählt.“ (Leistungen, Ablauf, Zitat), Umzug, Karriere (Foto, Button „Offene Stellen ansehen“ auf /karriere), Kontakt. Der Team-Bereich wurde am 03.12.2026 komplett entfernt |
| `karriere.html` | `/karriere` | Karriereseite (seit 03.12.2026): alle Inhalte der Recruiting-Seite drfrank-steuer.deine-wunschkanzlei.de in der Du-Form – Einstieg mit Eckdaten, Arbeitgeber, 12 Vorteile, Entwicklung, offene Stellen (live), Bewerbung in 4 Schritten, FAQ, Kontakt |
| `api/jobs.js` | `/api/jobs` | Vercel Function: holt die offenen Stellen aus heyrecruit (siehe „Karriereseite“) |
| `faq.html` | `/faq` | Häufige Fragen, Stand 20.11.2026, mit Steuer-Spickzettel 2026/2027 und FAQ-Schema (JSON-LD). Themenblock „Digital und KI“ (drei Fragen) am 03.12.2026 auf Wunsch komplett entfernt |
| `impressum.html` | `/impressum` | Impressum nach § 5 DDG inkl. berufsrechtlicher Angaben |
| `datenschutz.html` | `/datenschutz` | Datenschutzerklärung für Hosting bei Vercel |
| `404.html` | – | Fehlerseite |
| `api/contact.js` | `/api/contact` | Vercel Function für das Kontaktformular |

## Ansehen und veröffentlichen

**Lokal ansehen:** `index.html` per Doppelklick öffnen – alles funktioniert, auch die Links zwischen den Seiten.
Mit Kontaktformular-Test und „schönen“ URLs: im Ordner `npx vercel dev` ausführen.

**Auf Vercel veröffentlichen:**
1. Ordner in ein GitHub-Repository legen und in Vercel importieren (Framework: „Other“, kein Build-Befehl, Output: Projektwurzel) – oder im Ordner `npx vercel` ausführen.
2. Domain `drfrank-steuer.de` im Vercel-Projekt verbinden.
3. `vercel.json` sorgt für saubere URLs (`/faq` statt `/faq.html`), Sicherheits-Header und Caching.

## Kontaktformular einrichten

Das Formular sendet an `/api/contact`, die Funktion verschickt eine E-Mail über die API von Resend.
In Vercel unter *Settings → Environment Variables* anlegen:

- `RESEND_API_KEY` – API-Schlüssel
- `CONTACT_TO` – z. B. `info@drfrank-steuer.de`
- `CONTACT_FROM` – Absender auf einer bei Resend verifizierten Domain, z. B. `Website <website@drfrank-steuer.de>`

Solange die Variablen fehlen, bietet das Formular automatisch den Versand über das E-Mail-Programm an.
Wer einen anderen Mailanbieter (z. B. mit Sitz in der EU) nutzen möchte, passt nur den `fetch`-Aufruf in `api/contact.js` an – und den Abschnitt 4 der Datenschutzerklärung.

## Vor dem Livegang – Checkliste

- [ ] **Entwurfsschutz entfernen:** In `vercel.json` den Header `X-Robots-Tag: noindex, nofollow` löschen – er verhindert, dass Suchmaschinen den Entwurf mit Platzhalter-Team indexieren.

Gelb markierte Stellen (`<mark class="todo">`) in Impressum und Datenschutz ausfüllen bzw. entfernen.

- [ ] **Team:** Der Team-Bereich mit den erfundenen Personen ist seit 03.12.2026 komplett entfernt (auch Menüpunkt und Bilder). Falls er zurückkommen soll: echte Namen und Fotos. Fotograf/in im Bildnachweis des Impressums eintragen.
- [ ] Zitat von Dr. Frank („Eine gute Steuererklärung …“) freigeben lassen oder ersetzen.
- [ ] USt-IdNr. ergänzen oder Abschnitt löschen; räumlichen Geltungsbereich der Berufshaftpflicht ergänzen.
- [ ] Umzug: Postleitzahl der Schwalbenstraße 2 (angenommen: 68309) und Umzugstermin bestätigen.
- [ ] Aussagen zur Arbeitsweise bestätigen: Mandantenportal und Beleg-App, Videoberatung, eingesetzte KI-Systeme mit AVV und § 62a StBerG-Verpflichtung.
- [ ] Mailanbieter für das Formular festlegen und in der Datenschutzerklärung eintragen.
- [ ] Vercel Web Analytics und Speed Insights deaktiviert lassen (sonst Datenschutzerklärung ergänzen).
- [ ] FAQ regelmäßig aktualisieren: Jahressteuergesetz 2026 (Bundesrat steht aus) und Einkommensteuerreformgesetz 2027 (im parlamentarischen Verfahren) – Stand jeweils im Kopf der FAQ-Seite und in `faq.html` ändern.

## Design-System

**Farben** (Vorgabe): Bordeaux `#631937` (Variable `--ruby`, Hover `--ruby-deep` `#4C1029`; Handlungen, Flächen, Wortmarke, Favicon – seit 03.12.2026 an den Pullover von Dr. Frank auf den Fotos angepasst, vorher Ruby Red `#A31621`) · Snow `#FCF7F8` (Grundfläche) · Pale Slate `#CED3DC` (Linien) · Air Force Blue `#4E8098` (Marke, große Flächen) · Sky Blue `#90C2E7` (Akzentflächen).
Abgeleitet für gut lesbare Texte: Ink `#1C2B36`, `#46606F`, `#3B6479`.
Dunkelblau `#17324A` (`--navy`, aus Air Force Blue abgeleitet): Fläche des Leistungsbereichs, Snow darauf 12 : 1. Ruby auf Dunkelblau nur als Fläche oder dicke Linie, nie als Schrift.

**Schrift:** Fira Sans (300/400/500/600), lokal gehostet als WOFF – keine Verbindung zu Google.
Lizenz: SIL Open Font License 1.1 (https://openfontlicense.org).

**Typo-Skala** (Perfect Fourth, mit `clamp()` von 360 bis 1440 px Viewport):
h1 5.61rem · h2 4.209rem · h3 3.157rem · h4 2.369rem · h5 1.777rem · h6 1.333rem · p 1rem · small 0.75rem · xs 0.563rem.

**Zeichen:** § Paragraf · Σ Summe · € Euro · % Prozent · = Gleich · + Plus – standen als Kreis an den Porträts im Team-Bereich (am 03.12.2026 entfernt); auf der Karriereseite markiert ein „+“ die Vorteile.
Weitere Elemente: Textmarker auf „Ruhe.“ sowie dezent auf „Erst reden.“ (Kontakt); „zuhören.“ ist mit der Team-Überschrift entfallen, Umzugs-Abschnitt mit der neuen Adresse in feiner Schrift.

**Leistungsbereich (`#leistungen`, seit 27.11.2026):** Leistungen und Ablauf stehen in einem einzigen dunkelblauen Bereich, damit man alles an einer Stelle liest. Reihenfolge: drei helle Karten (privat, Unternehmen, Vereine; Überschrift, Satz und Liste bündig, Haken in Ruby) · „Vom Schuhkarton zum Steuerbescheid.“ (vier Schritte, Nummern in Ruby-Kreisen) · Zitat von Dr. Frank mit Termin- und Telefon-Button (mobil ohne Buttons, die Leiste unten übernimmt). Das Zitat steht auf Dunkelblau und hat deshalb keinen Textmarker. Auf Wunsch ersatzlos entfernt: „Die KI sortiert. Wir denken mit.“ (vier Eigenschaften, Datenschutz-Hinweis zur KI), „Technik spart Zeit. Die nehmen wir uns für Sie.“ mit Beratungsbild, die doppelte Linie über dem Zitat, das Teamwork-Bild und das Gruppenfoto im Team-Bereich (Bilddateien am 03.12.2026 gelöscht). Im Menü steht nur noch „Leistungen“.

**Logo:** Typografische Wortmarke in zwei Zeilen, „Dr. Andreas Frank“ und „Steuerberatung“, beide in Ruby, Fira Sans Light, gleich groß. Auf der Website steht sie 40 px vom linken Rand, bewusst außerhalb des Rasters (Vorbild: Identity Lab / Kanzlei Denk); Kopf- und Fußzeile gleich groß, bis 52 px Schriftgröße. Auf dunklem Grund steht die Wortmarke in Snow, weil Ruby auf Ink kaum lesbar ist (1,8 : 1). Dateien: `assets/logo.svg` (Ruby), `assets/logo-negativ.svg` (Snow), Schrift in Pfaden. Favicon, Apple-Touch-Icon und App-Icon zeigen seit 27.11.2026 „DAF“ in Snow auf Ruby (Fira Sans SemiBold in Pfaden, kräftiger als die Wortmarke, damit es auch mit 16 px lesbar bleibt). Quelle: `favicon.svg` bzw. `assets/logo-zeichen.svg`; daraus `favicon.ico` (16/32/48 px), `apple-touch-icon.png` (180 px, volle Fläche, iOS rundet selbst) und `icon-512.png`. Die Icon-Links tragen einen Versions-Parameter, damit Browser das neue Icon laden.

**Handlungsfarben:** Call to Action überall Ruby (Hover Ruby dunkel). Daneben das Telefon als Linien-Button mit Rand und Schrift in Ruby, beim Überfahren gefüllt; auf dunklem Grund (FAQ-Band) bleibt er weiß. Textmarker knallgelb (`--marker: #FFE600`), nur an drei Stellen auf hellem Grund: „Ruhe.“ im Hero (gezogen beim Laden), „zuhören.“ und „Erst reden.“ (gezogen, wenn sie beim Scrollen ins Bild kommen; main.js setzt `.is-marked`). Auf den blauen Flächen bewusst kein Gelb.



## Zugangsschutz (Entwurf)

Vor der ganzen Website liegt eine Anmeldeseite (`middleware.js`, Vercel Routing Middleware). Das Passwort steht nicht im Code, sondern in der Vercel-Umgebungsvariable `SITE_PASSWORD` (Production und Preview, Typ „sensitive“). Nach der Anmeldung gilt der Zugang 30 Tage (Cookie `drf_zugang`, HttpOnly); `/abmelden` meldet ab. Frei bleiben nur CSS, Schriften, Favicon und robots.txt, die die Anmeldeseite selbst braucht. Ein neues Passwort in Vercel setzen und neu deployen – alte Anmeldungen verfallen dann automatisch.

Beim Livegang: `middleware.js` löschen und `SITE_PASSWORD` in Vercel entfernen.

## Grafitecture-Feld

Ganz unten in Impressum und Datenschutz steht das Grafitecture-Feld (Lime-Fläche mit Logo, „Marken mit KI.“, Link auf https://www.grafitecture.de/ in neuem Fenster). Quelle ist das Kit `kit/grafitecture-credit/` (v1.2, Original in `grafitecture/lannee_webseite`): Markup = Inhalt von `snippet.de.html`, CSS = letzter Block in `assets/css/style.css`, beides unverändert. Farben und Größe gehören der Agentur und werden nicht an das Designsystem angepasst. Der Ordner `kit/` wird über `.vercelignore` nicht ausgeliefert. Änderungen nur im Kit machen und neu kopieren.

## Bilder

Seit 03.12.2026 nur echte Fotos von Dr. Andreas Frank (Fotoshooting, Originale „Portrait_Anzeige-04/-08/-09.jpg“ in Adobe RGB). Für das Web nach sRGB umgerechnet, zugeschnitten und als WebP gespeichert, ohne Metadaten:

| Datei | Original | Einsatz |
|---|---|---|
| `dr-frank-hero-v2-560/800/1200.webp` | Portrait_Anzeige-09, 4 : 5; links um Schulter und Hintergrund erweitert (Higgsfield Outpaint, 03.12.2026), Dr. Frank steht mittig. Das Originalfoto ist unverändert eingesetzt, nur der linke Rand ist generiert | Startseite oben |
| (gelöscht 03.12.2026) `dr-frank-team-480/800.webp` | Portrait_Anzeige-04, 4 : 5 | war Teamkarte Dr. Frank, mit dem Team-Bereich entfernt |
| `dr-frank-kanzlei-960/1600.webp` | Portrait_Anzeige-08, 3 : 2 (Desktop per CSS 2 : 1) | Karriere, über dem Text |

Alle KI-generierten Personenbilder (Higgsfield) wurden am 03.12.2026 gelöscht. Bilder werden 30 Tage gecacht – neue Fotos deshalb immer unter neuem Dateinamen einbinden.
`assets/img/og-image.jpg` ist das Vorschaubild für Social Media und Messenger (rechts das Foto Portrait_Anzeige-09); die Links tragen einen Versions-Parameter.

## Karriereseite

**Wie die Bewerbung läuft:** Die Kanzlei nutzt das Bewerberportal heyrecruit (https://drfrank-steuer.heyrecruit.de, eingerichtet von der Recruiting-Agentur Solutions OD, die auch die Seite drfrank-steuer.deine-wunschkanzlei.de baut). Dort steht jede Stelle mit Aufgaben, Profil und Vorteilen. Bewerben: Lebenslauf hochladen (wird ausgelesen und füllt das Formular vor), Anrede, Name, E-Mail, Mobilnummer, optional Gehaltsvorstellung und Starttermin, Datenschutz-Häkchen – kein Anschreiben; alternativ per WhatsApp (Chat mit der Agentur-Nummer, Stellenkennung wird mitgeschickt). Danach laut Recruiting-Seite: kurze Fragen, Kennenlernen, Probetag im Team. heyrecruit setzt Cookie-Banner und Google Tag Manager ein.

**Auf unserer Website:** `karriere.html` zeigt alle Inhalte selbst (eigenes Design, keine Fremd-Skripte, keine Cookies). Die Stellenliste kommt live aus heyrecruit:
- `api/jobs.js` ruft serverseitig https://drfrank-steuer.heyrecruit.de/?page=jobs ab und liest das JSON, das heyrecruit dort zu jeder Stelle mitliefert (Titel, Untertitel, Beschäftigungsart, Ort, Anzeigentext). Antwort als JSON, bei Vercel 30 Minuten gecacht. Keine Zugangsdaten nötig.
- `assets/js/karriere.js` lädt `/api/jobs` und ersetzt damit die Liste im HTML (aufklappbar: Aufgaben und Profil, Buttons „Jetzt bewerben“ und „Ganze Stellenanzeige“ in neuem Fenster). Antwortet die Funktion nicht, bleibt der Stand im HTML stehen (Stand 03.12.2026, sechs Stellen). Neue oder gelöschte Stellen in heyrecruit erscheinen also automatisch.
- `/api/jobs` ist von der Anmeldeseite (middleware.js) ausgenommen – öffentliche Daten.
- „Karriere“ im Menü aller Seiten und in der Fußzeile führt auf `/karriere`; die Startseite zeigt im Karriere-Abschnitt „Offene Stellen ansehen“. Die alte Seite deine-wunschkanzlei.de ist nicht mehr verlinkt.

**Offen:** Teamgröße widerspricht sich auf der Recruiting-Seite („5-köpfiges Team“ oben, „Team aus 10 Mitarbeitenden“ im Text und in allen Anzeigen) – auf unserer Seite steht deshalb vorerst keine Zahl. Tippfehler „Merjährige“ in den Anzeigen Finanz-/Bilanzbuchhalter, Steuerfachwirt, Steuerfachangestellter direkt in heyrecruit korrigieren (erscheint sonst auch bei uns). Datenschutzerklärung Abschnitt 6: Rolle von heyrecruit/Agentur und Speicherdauer klären (gelb markiert).
