#!/bin/bash
# 서버에서 한 번 돌린다: sudo ./issue-cert.sh api.example.com you@example.com
# 첫 발급은 80번이 비어 있을 때(nginx 를 띄우기 전) 해야 한다.
set -euo pipefail

DOMAIN="${1:?도메인을 준다}"
EMAIL="${2:?인증서 만료 알림을 받을 메일을 준다}"

apt-get update -y
apt-get install -y certbot
mkdir -p /var/www/certbot

certbot certonly --standalone -d "$DOMAIN" -m "$EMAIL" --agree-tos --non-interactive

# 갱신은 nginx 가 80번을 쥔 채로 한다.
cat > "/etc/letsencrypt/renewal-hooks/deploy/reload-nginx.sh" <<'HOOK'
#!/bin/bash
docker exec moneyMinder-nginx nginx -s reload
HOOK
chmod +x /etc/letsencrypt/renewal-hooks/deploy/reload-nginx.sh

sed -i 's#^authenticator = standalone#authenticator = webroot#' "/etc/letsencrypt/renewal/${DOMAIN}.conf"
grep -q '^webroot_path' "/etc/letsencrypt/renewal/${DOMAIN}.conf" || \
  printf 'webroot_path = /var/www/certbot,\n[[webroot_map]]\n%s = /var/www/certbot\n' "$DOMAIN" >> "/etc/letsencrypt/renewal/${DOMAIN}.conf"

certbot renew --dry-run
