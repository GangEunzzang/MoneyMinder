output "public_ip" {
  value = oci_core_public_ip.app.ip_address
}

output "ssh" {
  value = "ssh ubuntu@${oci_core_public_ip.app.ip_address}"
}

output "api_fqdn" {
  value = var.cloudflare_zone_id != "" ? cloudflare_record.api[0].hostname : null
}
