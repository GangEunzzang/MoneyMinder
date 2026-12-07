resource "cloudflare_record" "api" {
  count = var.cloudflare_zone_id != "" ? 1 : 0

  zone_id = var.cloudflare_zone_id
  name    = var.api_hostname
  type    = "A"
  content = oci_core_public_ip.app.ip_address
  ttl     = 300

  # Let's Encrypt 발급과 앱 요청이 서버로 바로 오게 한다.
  proxied = false
}
