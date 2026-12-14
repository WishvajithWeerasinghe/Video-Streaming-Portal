
#!/usr/bin/env bash
set -Eeuo pipefail

cd "$HOME/video-portal"

NEW_TAG="${1:?Usage: deploy.sh BUILD_NUMBER}"

if [[ ! "$NEW_TAG" =~ ^[0-9]+$ ]]; then
    echo "ERROR: Invalid build number."
    exit 1
fi

PREVIOUS_TAG=$(sed -n 's/^IMAGE_TAG=//p' .env | tail -n 1)

if [[ -z "$PREVIOUS_TAG" ]]; then
    echo "ERROR: Previous image tag not found."
    exit 1
fi

echo "Previous version: $PREVIOUS_TAG"
echo "New version: $NEW_TAG"

check_health() {
    echo "Checking API health..."

    if ! sudo docker compose exec -T api node -e '
      fetch("http://127.0.0.1:4000/health")
        .then(async r => {
          const body = await r.json();
          console.log(body);
          if (!r.ok || body.status !== "ok") process.exit(1);
        })
        .catch(() => process.exit(1));
    '; then
        echo "ERROR: API health check failed."
        return 1
    fi

    echo "Checking frontend..."

    if ! curl --fail --silent --show-error \
        --max-time 15 http://localhost/ >/dev/null; then
        echo "ERROR: Frontend health check failed."
        return 1
    fi
}

rollback() {
    echo "Rolling back to version $PREVIOUS_TAG..."

    if ! sudo env IMAGE_TAG="$PREVIOUS_TAG" docker compose pull api client; then
        echo "ERROR: Could not pull previous images."
        return 1
    fi

    if ! sudo env IMAGE_TAG="$PREVIOUS_TAG" docker compose up \
        -d --no-deps --force-recreate \
        --wait --wait-timeout 120 api client; then
        echo "ERROR: Could not restart previous version."
        return 1
    fi

    if ! check_health; then
        echo "ERROR: Previous version failed health checks."
        return 1
    fi

    echo "Rollback successful: $PREVIOUS_TAG"
}

deployment_failed() {
    local exit_code=$?
    trap - ERR

    echo "ERROR: Deployment failed."

    if rollback; then
        echo "Previous application version restored."
        exit "$exit_code"
    else
        echo "CRITICAL: Automatic rollback failed."
        sudo docker compose ps
        exit 1
    fi
}

trap deployment_failed ERR

echo "Pulling new images..."
sudo env IMAGE_TAG="$NEW_TAG" docker compose pull api client

echo "Deploying new version..."
sudo env IMAGE_TAG="$NEW_TAG" docker compose up \
    -d --no-deps --force-recreate \
    --wait --wait-timeout 120 api client

check_health

sed -i "s/^IMAGE_TAG=.*/IMAGE_TAG=$NEW_TAG/" .env

trap - ERR

echo "Deployment successful: $NEW_TAG"
sudo docker compose ps
