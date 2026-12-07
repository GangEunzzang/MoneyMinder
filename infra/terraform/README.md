# 서버 (오라클 클라우드 상시 무료)

백엔드 · MySQL · Redis 를 올릴 ARM 서버 한 대와 네트워크, DNS 레코드, 과금 알림을 만든다.

| 만드는 것 | 내용 |
|---|---|
| 네트워크 | VCN · 공개 서브넷 · 인터넷 게이트웨이, 22 · 80 · 443 만 받음 |
| 서버 | `VM.Standard.A1.Flex` 2 OCPU · 12GB · Ubuntu 24.04, 부트 볼륨 100GB |
| 주소 | 예약 공인 IP (서버를 다시 만들어도 주소가 남는다) |
| DNS | `api.<도메인>` A 레코드 (Cloudflare, zone id 를 줄 때만) |
| 과금 알림 | 월 1달러 예산의 1% 를 넘으면 메일 (메일 주소를 줄 때만) |

첫 부팅 때 Docker · compose · 스왑 2GB 를 넣고 서버 안 방화벽에서 80 · 443 을 연다(`cloud-init.yaml`).

## 사람이 먼저 할 일

1. 오라클 클라우드 계정을 만든다. **홈 리전은 서울(`ap-seoul-1`)** — 나중에 바꿀 수 없고, 춘천은 ARM 서버를 만들 수 없다.
2. 계정을 종량제(Pay As You Go)로 바꾼다. 상시 무료 한도는 그대로이고, 쓰지 않는 무료 서버를 회수하는 대상에서 벗어난다고 알려져 있다.
3. 사용자 설정에서 API 서명 키를 만든다 → `tenancy_ocid` · `user_ocid` · `fingerprint` · 개인 키(PEM).
4. 상태 파일용 비공개 버킷 `moneyminder-tfstate` 를 만들고 Customer Secret Key 를 발급한다.
5. (선택) Cloudflare 에 도메인을 두고 DNS 편집 권한만 가진 API 토큰을 만든다.

값은 저장소에 적지 않는다. 원본은 저장소 밖에 보관하고 GitHub Actions 시크릿에 넣는다.

## 시크릿

| 시크릿 | 무엇 |
|---|---|
| `OCI_TENANCY_OCID` `OCI_USER_OCID` `OCI_FINGERPRINT` `OCI_PRIVATE_KEY` | 오라클 API 서명 키 |
| `OCI_STATE_ENDPOINT` | `https://<namespace>.compat.objectstorage.ap-seoul-1.oraclecloud.com` |
| `OCI_STATE_ACCESS_KEY` `OCI_STATE_SECRET_KEY` | 상태 버킷의 Customer Secret Key |
| `SERVER_SSH_PUBLIC_KEY` | 서버에 넣을 SSH 공개 키 |
| `CLOUDFLARE_API_TOKEN` `CLOUDFLARE_ZONE_ID` | (선택) DNS |
| `ALERT_EMAIL` | (선택) 과금 알림 받을 주소 |

## 돌리기

Actions → **Infra** → Run workflow 에서 `plan` 을 먼저 보고 `apply` 를 고른다.

로컬에서 돌릴 때:

```sh
cp backend.hcl.example backend.hcl        # endpoint 채우기
export AWS_ACCESS_KEY_ID=... AWS_SECRET_ACCESS_KEY=...
export TF_VAR_private_key="$(cat ~/.oci/oci_api_key.pem)"
cp terraform.tfvars.example terraform.tfvars
terraform init -backend-config=backend.hcl
terraform plan
```

Terraform 은 1.5.x 를 쓴다.

## 막힐 때

- **`Out of host capacity`** — 무료 ARM 자리가 없다는 뜻이다. 시간을 두고 다시 돌리거나 `availability_domain_index` 를 바꾼다.
- **서버는 떴는데 80 · 443 이 안 열린다** — 오라클은 방화벽이 두 겹이다. 보안 목록(여기서 만든다)과 서버 안 iptables(`cloud-init.yaml`)를 둘 다 본다. `sudo iptables -L INPUT --line-numbers` 에서 80 · 443 ACCEPT 가 REJECT 보다 위에 있어야 한다.
- **과금 알림이 왔다** — A1 합계가 2 OCPU · 12GB, 블록 볼륨 합계가 200GB 를 넘지 않는지 본다.

## 지키는 것

- 서버에 DB 가 있다. 이미지나 `cloud-init.yaml` 이 바뀌어도 서버를 다시 만들지 않게 해 두었다. 다시 만들어야 하면 백업을 먼저 확인한다.
- 상태 파일 · `*.tfvars` · `backend.hcl` 은 커밋하지 않는다.
