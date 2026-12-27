#!/usr/bin/env bash
# Signs the Codex of the server in to ChatGPT. Run it from the Mac, then open the link it prints in a browser there:
# the answer (localhost:1455) is relayed to the container.
set -euo pipefail
HOST="${HOST:-nipoji}"
ssh -t -o ExitOnForwardFailure=yes -L 1455:127.0.0.1:1455 "$HOST" 'export KUBECONFIG=~/.kube/config
  kubectl -n site port-forward deploy/dring 1455:1455 >/dev/null 2>&1 & trap "kill $!" EXIT
  kubectl -n site exec -it deploy/dring -- sh -c "mkdir -p /data/codex && codex login"'
