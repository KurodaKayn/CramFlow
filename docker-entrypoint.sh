#!/bin/sh

cd /workspace

echo "--- CramFlow dev container starting ---"

LOCKFILE_HASH_FILE="/tmp/.pnpm-lock-hash"

run_install_and_build() {
    echo "[entrypoint] Running pnpm install..."
    pnpm install --frozen-lockfile --store-dir /pnpm/store || return 1
    echo "[entrypoint] Building shared package..."
    pnpm --filter @cramflow/shared build || return 1
    md5sum pnpm-lock.yaml 2>/dev/null | awk '{print $1}' > "$LOCKFILE_HASH_FILE"
    echo "[entrypoint] Install + build complete."
}

check_and_sync() {
    local current_hash stored_hash
    current_hash=$(md5sum pnpm-lock.yaml 2>/dev/null | awk '{print $1}')
    stored_hash=""
    [ -f "$LOCKFILE_HASH_FILE" ] && stored_hash=$(cat "$LOCKFILE_HASH_FILE")

    if [ -z "$current_hash" ] || [ "$current_hash" != "$stored_hash" ]; then
        run_install_and_build
    fi
}

# Initial sync (or first run)
check_and_sync

# Background watcher: poll lockfile every 10s for changes
watch_lockfile() {
    while true; do
        sleep 10
        check_and_sync
    done
}

watch_lockfile &
WATCHER_PID=$!

# Graceful shutdown: kill watcher + all child processes on exit
cleanup() {
    echo "[entrypoint] Shutting down..."
    kill $WATCHER_PID 2>/dev/null || true
    pkill -P $$ 2>/dev/null || true
    wait
    exit 0
}
trap cleanup SIGTERM INT HUP 2>/dev/null || true

# Foreground: dev servers (blocking)
echo "[entrypoint] Starting dev servers..."
exec pnpm dev
