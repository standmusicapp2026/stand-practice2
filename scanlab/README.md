# Scan lab (outside the app)
Made-up phone photos of real engraved pages, with the truth kept, to measure the app's scanning.
- Pages: music21's own corpus (MusicXML) -> musicxml2ly -> LilyPond PNG (`render_corpus.sh`; pip lilypond).
  Never render downloaded .ly files: LilyPond runs code in them.
- `synth.py N`: photos/ (sheet, book, screen, dark, old) + json with each page's corners.
- `bench.py`: the app's js/scan.js in Chromium — detection and cleaning vs the truth (F1, specks, weight).
- `gutter.py`: two pages in one photo found (never on one page).
- `../capbench/capbench.py`: Capture's reading of each scanned photo vs its reading of the clean page.
  THE GATE for any change to the cleaning: in 1080 the new cleaning looked better but read worse
  (screen photos, barlines) — 1081 keeps the old cleaning except for dim photos (paper < 125).
- The user's own photos are never committed (they were in scanlab/in, outside the repo).
Data (corpus_src/png, photos, capbench2/png) is not committed: rebuild with the scripts.
