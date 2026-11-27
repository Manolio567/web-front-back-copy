#!/usr/bin/env bash
# Gestiona el PostgreSQL local instalado en el entorno conda "back".
# Uso: ./scripts/postgres.sh {start|stop|restart|status}
set -euo pipefail

CONDA_ENV="${CONDA_ENV:-back}"
PG_BIN="${HOME}/miniconda3/envs/${CONDA_ENV}/bin"
PG_DATA="${PG_DATA:-${HOME}/pgdata}"
DB_NAME="${DB_NAME:-tuto_django}"
DB_USER="${DB_USER:-admin}"
DB_PASSWORD="${DB_PASSWORD:-admin}"
DB_PORT="${DB_PORT:-5432}"

init_cluster() {
    if [[ ! -f "${PG_DATA}/PG_VERSION" ]]; then
        mkdir -p "${PG_DATA}"
        printf '%s\n' "${DB_PASSWORD}" | \
            "${PG_BIN}/initdb" -D "${PG_DATA}" -U "${DB_USER}" \
            --pwfile=/dev/stdin --auth-host=scram-sha-256 --auth-local=trust
    fi
}

start() {
    init_cluster
    if "${PG_BIN}/pg_ctl" -D "${PG_DATA}" status >/dev/null 2>&1; then
        echo "PostgreSQL ya está en ejecución."
    else
        "${PG_BIN}/pg_ctl" -D "${PG_DATA}" \
            -o "-h 127.0.0.1 -p ${DB_PORT}" \
            -l "${PG_DATA}/server.log" start
    fi
    PGPASSWORD="${DB_PASSWORD}" "${PG_BIN}/createdb" \
        -h 127.0.0.1 -p "${DB_PORT}" -U "${DB_USER}" "${DB_NAME}" 2>/dev/null || true
}

case "${1:-}" in
    start)   start ;;
    stop)    "${PG_BIN}/pg_ctl" -D "${PG_DATA}" stop ;;
    restart) "${PG_BIN}/pg_ctl" -D "${PG_DATA}" stop >/dev/null 2>&1 || true; start ;;
    status)  "${PG_BIN}/pg_ctl" -D "${PG_DATA}" status ;;
    *) echo "Uso: $0 {start|stop|restart|status}" >&2; exit 1 ;;
esac
