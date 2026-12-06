#!/usr/bin/env bash
# Restore test for a production backup (DEPLOY.md, section 7): restores a pg_dump custom-format file
# into a throwaway Postgres 16 container, checks the core tables and prints their row counts, then
# removes the container. It never connects to the production database or to S3.
#
#   infra/backup/pg-restore-test.sh /tmp/restore.dump
set -euo pipefail

DUMP="${1:?usage: pg-restore-test.sh <file.dump>}"
test -s "$DUMP" || { echo "dump file is missing or empty: $DUMP" >&2; exit 1; }
CONTAINER="platyko-restore-test-$$"
PASSWORD="$(openssl rand -hex 16)"
trap 'docker rm -f "$CONTAINER" >/dev/null 2>&1 || true' EXIT

docker run -d --name "$CONTAINER" -e POSTGRES_USER=platyko -e POSTGRES_PASSWORD="$PASSWORD" -e POSTGRES_DB=platyko postgres:16 >/dev/null
for _ in $(seq 1 30); do
  docker exec "$CONTAINER" pg_isready -U platyko -d platyko >/dev/null 2>&1 && break
  sleep 1
done
docker exec "$CONTAINER" pg_isready -U platyko -d platyko >/dev/null

echo "restoring $DUMP into a scratch database"
docker exec -i "$CONTAINER" pg_restore -U platyko -d platyko --no-owner --exit-on-error < "$DUMP"

for table in User ItemAttempt Item Match LessonCompletion; do
  count="$(docker exec "$CONTAINER" psql -U platyko -d platyko -tAc "SELECT count(*) FROM \"$table\"")"
  echo "$table: $count rows"
done
echo "restore test passed"
