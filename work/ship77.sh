#!/bin/bash
SP=/home/claude
cd /home/claude/ui; FULL=$(git rev-parse 3b9686f)
ID=""; for i in $(seq 1 240); do ID=$(gh run list -b ai-simtest -L 5 --json databaseId,headSha -q ".[] | select(.headSha==\"$FULL\") | .databaseId" | head -1); [ -n "$ID" ] && break; sleep 10; done
[ -z "$ID" ] && { echo "no simtest run"; exit 1; }
while :; do st=$(gh run view $ID --json status,conclusion -q ".status+\" \"+.conclusion" 2>/dev/null); case "$st" in completed*) break;; esac; sleep 60; done; [ "$st" = "completed success" ]; c=$?
echo "simtest77 exit $c"; [ $c -eq 0 ] || { gh run view $ID --log-failed 2>/dev/null | grep -i "error" | head -20; exit 1; }
cd /home/claude/tffix && git fetch -q origin testflight ai-simtest && git checkout -q origin/testflight && git checkout 3b9686f -- . && git add -A && git commit -q -F - <<'M'
Winks only while really looking at the iPad; a dot at every part of a set; the scanner outline kept on screen; tool names fitted; book-curl straightening held back

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01MdcEQbT8oXvGaJ431rwsoL
M
git push -q origin HEAD:testflight 2>&1 | grep -v moved; sleep 20
TID=$(gh run list -b testflight -L 1 --json databaseId -q '.[0].databaseId'); while :; do st=$(gh run view $TID --json status,conclusion -q ".status+\" \"+.conclusion" 2>/dev/null); case "$st" in completed*) break;; esac; sleep 60; done; [ "$st" = "completed success" ]
echo "testflight77 exit $? run $(gh run list -b testflight -L 1 --json number -q '.[0].number')"
