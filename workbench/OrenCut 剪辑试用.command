#!/bin/zsh
set -eu
cd -- "${0:A:h}"

node_bin=""
for candidate in \
  "$HOME/.hermes/tools/node-26.12.1-darwin-arm64/bin/node" \
  "$(command -v node 2>/dev/null || true)" \
  "/opt/homebrew/bin/node" \
  "/usr/local/bin/node" \
  "$HOME/.volta/bin/node" \
  "$HOME/.nvm/current/bin/node"
do
  if [[ -n "$candidate" && -x "$candidate" ]]; then
    if "$candidate" -e "const [maj, min] = process.versions.node.split('.').map(Number); process.exit(maj > 22 || (maj === 22 && min >= 2) ? 0 : 1)" 2>/dev/null; then
      node_bin="$candidate"
      break
    fi
  fi
done

if [[ -z "$node_bin" ]]; then
  printf '%s\n' '未找到可用的本机 Node.js（需要 >= 22.2）。' >&2
  exit 1
fi

if [[ ! -f "node_modules/openfilm/package.json" ]]; then
  printf '%s\n' '缺少 OpenFilm 0.5.2 依赖，请先在本目录运行：npm ci' >&2
  exit 1
fi

exec "$node_bin" launch.mjs "$@"
