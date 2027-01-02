#!/usr/bin/env bash
# deploy/seal-secrets.sh
#
# Wrap kubeseal with the cluster's public cert + the prod-gmvis namespace.
# SealedSecrets for prod-gmvis live in cititech-tech/k8s-cluster under
# flux/apps/gmvis/production/ (NOT in this Helm chart).
#
# Usage:
#   cat plain-secret.yaml | deploy/seal-secrets.sh > gmvis-app.sealedsecret.yaml
#
# The plain YAML on stdin must be a regular Kubernetes Secret manifest.
# kubeseal is available from https://github.com/bitnami-labs/sealed-secrets/releases

set -euo pipefail

CERT_PATH="${SEALED_SECRETS_CERT:-/home/asif/dev/cititech/talos-cluster/terraform/k8s-base/sealed-secrets/pub-cert.pem}"
NAMESPACE="${SEALED_SECRETS_NAMESPACE:-prod-gmvis}"

if [[ ! -f "$CERT_PATH" ]]; then
  echo "error: sealed-secrets public cert not found at $CERT_PATH" >&2
  echo "override with SEALED_SECRETS_CERT=/path/to/pub-cert.pem" >&2
  exit 1
fi

if ! command -v kubeseal >/dev/null 2>&1; then
  echo "error: kubeseal not found on PATH" >&2
  echo "install from https://github.com/bitnami-labs/sealed-secrets/releases" >&2
  exit 1
fi

kubeseal \
  --cert "$CERT_PATH" \
  --format yaml \
  --namespace "$NAMESPACE" \
  --scope strict
