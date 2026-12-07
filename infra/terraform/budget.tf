resource "oci_budget_budget" "guard" {
  count = var.alert_email != "" ? 1 : 0

  compartment_id = var.tenancy_ocid
  display_name   = "moneyminder-free-tier-guard"
  description    = "상시 무료 한도 밖 과금이 생기면 알린다"
  amount         = 1
  reset_period   = "MONTHLY"
  target_type    = "COMPARTMENT"
  targets        = [var.tenancy_ocid]
}

resource "oci_budget_alert_rule" "any_spend" {
  count = var.alert_email != "" ? 1 : 0

  budget_id      = oci_budget_budget.guard[0].id
  display_name   = "any-spend"
  type           = "ACTUAL"
  threshold      = 1
  threshold_type = "PERCENTAGE"
  recipients     = var.alert_email
  message        = "MoneyMinder 테넌시에 과금이 생겼다. 상시 무료 한도를 넘는 자원이 있는지 확인한다."
}
