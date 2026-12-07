#!/bin/bash
# runall, but skipping the tests already in the summary (so it can pick up after a pause); SP and PORT from env
SP=${SP:-/home/claude/work}; cd /home/claude/tools
LIST=$(grep -o 'for t in .*; do' runall.sh | sed 's/for t in //; s/; do//')
for t in $LIST; do
  [ -f $t.py ] || continue
  grep -q "^$t exit=" $SP/t/_summary.txt 2>/dev/null && continue
  /home/claude/serve.sh
  s=$(date +%s); timeout 400 python3 $t.py > $SP/t/$t.txt 2>&1; c=$?
  echo "$t exit=$c $(( $(date +%s)-s ))s $(grep -c FAIL $SP/t/$t.txt) fails $(grep -ci 'pageerror\|Traceback' $SP/t/$t.txt) errs" >> $SP/t/_summary.txt
done
echo DONE >> $SP/t/_summary.txt
