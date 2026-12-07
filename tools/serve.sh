#!/bin/bash
# the test servers, started again if they died: 8836 and 8765 the app being changed, 8838 the app as it was
up() { curl -s -o /dev/null --max-time 2 localhost:$1/index.html || (cd $2 && nohup python3 -m http.server $1 >/dev/null 2>&1 &); }
up 8836 /home/claude/ui; up 8765 /home/claude/ui; up 8838 /home/claude/base; sleep 1
