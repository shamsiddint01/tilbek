#!/bin/sh
# Writes to a .part file first, so a broken copy never looks like a good one.
umask 077
while true; do
  file="/backups/tilbek-$(date +%F).dump"
  if pg_dump --format=custom --file="$file.part"; then
    mv "$file.part" "$file"
    echo "Saved $file"
    find /backups -name 'tilbek-*.dump' -mtime +14 -delete
    sleep 86400
  else
    echo "The backup failed. Trying again in 5 minutes." >&2
    rm -f "$file.part"
    sleep 300
  fi
done
