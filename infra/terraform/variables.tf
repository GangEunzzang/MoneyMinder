variable "tenancy_ocid" {
  type = string
}

variable "user_ocid" {
  type = string
}

variable "fingerprint" {
  type = string
}

variable "private_key" {
  description = "API 서명 키(PEM) 내용"
  type        = string
  sensitive   = true
}

variable "region" {
  description = "홈 리전. 상시 무료 자원은 홈 리전에서만 만들 수 있다"
  type        = string
  default     = "ap-seoul-1"
}

variable "compartment_ocid" {
  description = "비우면 테넌시 루트에 만든다"
  type        = string
  default     = ""
}

variable "availability_domain_index" {
  description = "용량 부족으로 생성이 실패하면 다른 번호로 바꿔 본다"
  type        = number
  default     = 0
}

variable "ssh_public_key" {
  type = string
}

variable "ssh_allowed_cidr" {
  description = "SSH 를 받을 주소 범위. GitHub Actions 배포가 들어오려면 전체를 열어야 한다"
  type        = string
  default     = "0.0.0.0/0"
}

variable "instance_ocpus" {
  description = "상시 무료 한도는 A1 합계 2 OCPU"
  type        = number
  default     = 2

  validation {
    condition     = var.instance_ocpus <= 2
    error_message = "상시 무료 한도(2 OCPU)를 넘으면 과금된다."
  }
}

variable "instance_memory_gb" {
  description = "상시 무료 한도는 A1 합계 12GB"
  type        = number
  default     = 12

  validation {
    condition     = var.instance_memory_gb <= 12
    error_message = "상시 무료 한도(12GB)를 넘으면 과금된다."
  }
}

variable "boot_volume_gb" {
  description = "상시 무료 한도는 블록 볼륨 합계 200GB"
  type        = number
  default     = 100

  validation {
    condition     = var.boot_volume_gb >= 50 && var.boot_volume_gb <= 200
    error_message = "부트 볼륨은 50~200GB 사이여야 한다."
  }
}

variable "cloudflare_api_token" {
  description = "DNS 편집 권한만 가진 토큰"
  type        = string
  sensitive   = true
  default     = ""
}

variable "cloudflare_zone_id" {
  description = "비우면 DNS 레코드를 만들지 않는다"
  type        = string
  default     = ""
}

variable "api_hostname" {
  type    = string
  default = "api"
}

variable "alert_email" {
  description = "과금 알림을 받을 주소. 비우면 예산 알림을 만들지 않는다"
  type        = string
  default     = ""
}
