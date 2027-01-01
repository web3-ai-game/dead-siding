#!/bin/bash
# 在 Ubuntu（已裝 node 22 以上與 Caddy）用 root 執行，安裝與更新都用這支：sudo bash setup.sh dead-siding.tgz play.example.com
# 只動 /srv/dead-siding、自己的 systemd 服務和自己的 Caddy 站台檔；同一台機器上的其他網站不受影響
set -euo pipefail
pkg="$(readlink -f "$1")"; domain="$2"; base=/srv/dead-siding; site=/etc/caddy/sites/dead-siding.caddy
[[ "$domain" =~ ^[a-z0-9.-]+\.[a-z]+$ ]] || { echo "網域格式不對：$domain"; exit 1; }
[ "$(node -p 'process.versions.node.split(".")[0]')" -ge 22 ] || { echo "node 要 22 以上"; exit 1; }
id siding >/dev/null 2>&1 || useradd --system --home "$base" --shell /usr/sbin/nologin siding
install -d -m 755 "$base"; new="$base/app.new"; rm -rf "$new"; mkdir "$new"; tar -xzf "$pkg" -C "$new" --no-same-owner; chmod -R a+rX "$new"
install -m 644 "$new/deploy/dead-siding.service" /etc/systemd/system/; systemctl daemon-reload
systemctl stop dead-siding 2>/dev/null || true
rm -rf "$base/app.old"; [ ! -d "$base/app" ] || mv "$base/app" "$base/app.old"; mv "$new" "$base/app"
systemctl enable --now dead-siding; sleep 2; curl -fsS -o /dev/null http://127.0.0.1:8095/ || { journalctl -u dead-siding -n 20 --no-pager; exit 1; }
install -d /etc/caddy/sites; tmp="$(mktemp)"; sed "s/play\.example\.com/$domain/" "$base/app/deploy/site.caddy" > "$tmp"
if ! cmp -s "$tmp" "$site"; then
  # 重載會切斷其他網站的 WebSocket，所以只在站台檔有變時做；驗證沒過就還原
  [ ! -f "$site" ] || cp "$site" "$site.bak"; install -m 644 "$tmp" "$site"
  grep -q 'import sites/\*' /etc/caddy/Caddyfile || printf '\nimport sites/*.caddy\n' >> /etc/caddy/Caddyfile
  if ! caddy validate --config /etc/caddy/Caddyfile >/dev/null 2>&1; then rm -f "$site"; [ ! -f "$site.bak" ] || mv "$site.bak" "$site"; echo "Caddy 設定沒過，已還原"; exit 1; fi
  rm -f "$site.bak"; systemctl reload caddy
fi
rm -f "$tmp"; echo "ok $base https://$domain"
