#!/bin/bash
# MusicXML (written by music21) -> LilyPond (musicxml2ly) on exactly one page -> PNG
f="$1"; B=/usr/local/lib/python3.13/site-packages/lilypond-binaries/bin; n=$(basename "$f" .xml)
cd /home/claude/capbench2/ly && timeout 60 $B/musicxml2ly -o "$n.ly" "$f" >/dev/null 2>&1 && printf '\n\\paper { page-count = 1 }\n' >> "$n.ly" && timeout 150 $B/lilypond -dno-point-and-click --png -dresolution=200 -o "/home/claude/capbench2/png/$n" "$n.ly" >/dev/null 2>&1 && echo ok || echo fail
