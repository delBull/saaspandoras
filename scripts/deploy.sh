#!/usr/bin/env bash
# Deploy sin gastar Build CPU de Vercel.
#
# Construye en la máquina local y sube el resultado ya compilado. Vercel sólo
# sirve archivos. Con esto el gasto de builds es cero.
#
# Uso:
#   ./scripts/deploy.sh pandoras-dashboard            # producción
#   ./scripts/deploy.sh pandoras-dashboard --preview  # preview, sin alias
#
# Requisitos:
#   - vercel CLI autenticado
#   - dependencias instaladas (bun install)
#   - estar en la app de Vercel que se va a desplegar (root directory = apps/x)

set -euo pipefail

PROJECT="${1:-}"
MODE="${2:-}"

if [ -z "$PROJECT" ]; then
  echo "uso: ./scripts/deploy.sh <proyecto> [--preview]" >&2
  exit 2
fi

if ! command -v vercel >/dev/null 2>&1; then
  echo "falta el CLI de Vercel" >&2
  exit 2
fi

echo "→ proyecto: $PROJECT"
echo "→ construyendo en local (no se factura en Vercel)"

# `vercel build` usa el vercel.json del proyecto y produce .vercel/output
vercel build --prod

echo "→ subiendo el resultado precompilado"
if [ "$MODE" = "--preview" ]; then
  vercel deploy --prebuilt --yes
else
  vercel deploy --prebuilt --prod --yes
fi

echo
echo "listo. recuerda: no actives builds automáticos en Vercel;"
echo "si hace falta revertir, el Ignored Build Step vuelve a su comando por paquete."
