#!/bin/sh
# sh scan.sh [file of private words, one per line]: stops if the files, the site or the whole commit history hold a secret or a personal detail.
# The word list is never part of this repository.
cd "$(dirname "$0")" || exit 2
SECRETS='gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,}|sk-[A-Za-z0-9_-]{20,}|AKIA[0-9A-Z]{16}|AIza[0-9A-Za-z_-]{30,}|xox[baprs]-[0-9A-Za-z-]{10,}|-----BEGIN [A-Z ]*PRIVATE KEY|/ical/[^ ]*private-|/feeds/calendars/user_|[A-Za-z0-9._%+-]+@(gmail|icloud|yahoo|outlook|hotmail)\.[a-z]+|[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.edu'
bad=0; hist=$(mktemp); git log --all -p --format='%an %ae %cn %ce %B' -- . ':!scan.sh' > "$hist" 2>/dev/null
look() { if grep -rIlE$2 "$1" . "$hist" --exclude-dir=.git --exclude=scan.sh; then bad=1; fi; }
look "$SECRETS" ""
if [ -n "$1" ]; then while IFS= read -r w; do [ -n "$w" ] && look "$w" i; done < "$1"; fi
rm -f "$hist"; [ $bad = 0 ] && echo "scan: nothing found" || { echo "scan: STOP, see the files above"; exit 1; }
