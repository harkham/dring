#!/usr/bin/env bash
# Puts the last commit online: https://dring.fabienjegu.fr/ (private, behind the login of the lobby).
# Sends the code to the server, builds the image there, pushes it to the local registry and applies deploy/k8s.yaml.
# Calls and lessons are not touched.
# Usage, from the Mac: deploy/deploy.sh           HOST=another-server deploy/deploy.sh
set -euo pipefail
cd "$(dirname "$0")/.."

HOST="${HOST:-nipoji}"
[ -z "$(git status --porcelain)" ] || { echo "Commit your changes first: only commits go online." >&2; exit 1; }
TAG="$(node -p 'require("./package.json").version')-$(git rev-parse --short HEAD)"

git archive --format=tar HEAD | ssh "$HOST" 'rm -rf ~/dring-build && mkdir ~/dring-build && tar xf - -C ~/dring-build'

ssh "$HOST" "set -e; export KUBECONFIG=~/.kube/config; cd ~/dring-build
  docker build -q -t localhost:5000/dring:$TAG .
  docker push -q localhost:5000/dring:$TAG
  # Without BuildKit, the build stage stays on the disk without a name, up to 1 GB each time. Its label leaves the images of
  # other projects alone. Removing a step uncovers the previous one, hence the loop. If it fails, the deployment goes on.
  while left=\$(docker images -q --filter dangling=true --filter label=dring.stage=build) && [ -n \"\$left\" ]; do
    docker rmi \$left >/dev/null || break
  done
  sed 's/IMAGE_TAG/$TAG/' deploy/k8s.yaml | kubectl apply -f -
  kubectl -n site rollout status deploy/dring --timeout=240s"

echo "Online: https://dring.fabienjegu.fr/ ($TAG)"
