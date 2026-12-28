#!/usr/bin/env bash

set -euo pipefail

origins="http://localhost:3000,http://localhost:3001"

private_addresses() {
  if command -v ip >/dev/null; then
    ip -o -4 addr show scope global | awk '{ split($4, addr, "/"); print addr[1] }'
  else
    ifconfig | awk '/inet / { print $2 }'
  fi
}

for ip in $(private_addresses | grep -E '^(10\.|172\.(1[6-9]|2[0-9]|3[0-1])\.|192\.168\.)' || true); do
  [[ -n "$ip" ]] || continue
  case ",$origins," in
    *",http://$ip:3000,"*) ;;
    *) origins="$origins,http://$ip:3000" ;;
  esac
  case ",$origins," in
    *",http://$ip:3001,"*) ;;
    *) origins="$origins,http://$ip:3001" ;;
  esac
done

printf '%s\n' "$origins"
