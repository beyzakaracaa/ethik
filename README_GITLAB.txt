ETHIK_ATLAS MIT GITLAB PAGES VERÖFFENTLICHEN
=============================================

WICHTIG:
Lade den INHALT dieses Ordners in das Hauptverzeichnis deines GitLab-Projekts hoch.
Die Datei .gitlab-ci.yml ist versteckt, muss aber unbedingt mit hochgeladen werden.

1. NEUES PROJEKT ERSTELLEN
- Bei GitLab anmelden.
- "New project" / "Create blank project" auswählen.
- Project name: Ethik_Atlas
- Für einen frei teilbaren Link: Visibility Level "Public" auswählen.
- Projekt erstellen.

2. DATEIEN HOCHLADEN
- Im GitLab-Projekt auf das Pluszeichen (+) klicken.
- "Upload file" auswählen.
- Diese Dateien hochladen:
  index.html
  app.js
  cases.json
  style.css
  world-map.svg
  .nojekyll
  .gitlab-ci.yml
- Commit message zum Beispiel: "EthikAtlas veröffentlichen"
- Änderungen auf den Standard-Branch committen.

TIPP FÜR VERSTECKTE DATEIEN AUF DEM MAC:
Im Finder mit Cmd + Shift + . versteckte Dateien anzeigen.
Dann siehst du .gitlab-ci.yml und .nojekyll.

3. PIPELINE PRÜFEN
- Links im Projekt: Build -> Pipelines.
- Die neue Pipeline sollte automatisch starten.
- Warten, bis "create-pages" grün / passed ist.

4. ÖFFENTLICHEN LINK FINDEN
- Links im Projekt: Deploy -> Pages.
- Dort zeigt GitLab die fertige Internetadresse an.

5. FALLS DIE SEITE EINE ANMELDUNG VERLANGT
- Settings -> General öffnen.
- "Visibility, project features, permissions" aufklappen.
- Bei Pages als Zugriffsoption "Everyone" einstellen.
- Änderungen speichern.

FEHLERSUCHE
- "No stages/jobs": .gitlab-ci.yml fehlt oder liegt nicht im Hauptverzeichnis.
- "index.html not found": Dateien liegen in einem Unterordner statt direkt im Hauptverzeichnis.
- Pipeline bleibt pending: Unter Settings -> CI/CD -> Runners prüfen, ob GitLab-hosted runners aktiviert sind.
- 404 nach erfolgreicher Pipeline: Deploy -> Pages öffnen und die dort angezeigte genaue URL benutzen.

Diese Version benötigt kein npm, kein Node.js und keinen API-Key.
