#!/bin/sh
# supervisord event listener, subscribed to PROCESS_STATE_FATAL only. supervisord keeps running
# after it gives up on a program, which would leave a dead gateway behind a running container.
# Stopping supervisord ends the container, so the Docker restart policy can do its work.
printf 'READY\n'
read -r _event || exit 0
echo 'infrabinder: a required process could not start; stopping the container' >&2
kill -TERM "$PPID"
