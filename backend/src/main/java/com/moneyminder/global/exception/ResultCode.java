package com.moneyminder.global.exception;

import java.util.Optional;
import java.util.function.Predicate;
import lombok.Getter;
import org.springframework.http.HttpStatus;

@Getter
public enum ResultCode {

    SUCCESS(200, HttpStatus.OK, "성공"),
    INTERNAL_ERROR(500, HttpStatus.INTERNAL_SERVER_ERROR, "서버 오류 발생"),
    INVALID_INPUT_VALUE(400, HttpStatus.BAD_REQUEST, "유효성 검증 실패"),
    NOT_FOUND(404, HttpStatus.NOT_FOUND, "없는 주소입니다."),
    METHOD_NOT_ALLOWED(405, HttpStatus.METHOD_NOT_ALLOWED, "이 주소는 이 요청 방식을 받지 않습니다."),
    UNSUPPORTED_MEDIA_TYPE(415, HttpStatus.UNSUPPORTED_MEDIA_TYPE, "이 주소는 이 형식의 본문을 받지 않습니다."),
    APP_PLATFORM_INVALID(400, HttpStatus.BAD_REQUEST, "플랫폼은 ios 또는 android 여야 합니다."),
    APP_VERSION_INVALID(400, HttpStatus.BAD_REQUEST, "앱 버전 형식이 올바르지 않습니다."),
    DUPLICATED_REQUEST(409, HttpStatus.CONFLICT, "같은 요청이 동시에 들어왔습니다. 다시 시도해 주세요."),
    CLIENT_KEY_DELETED(410, HttpStatus.GONE, "이미 지운 항목입니다."),

    //user
    USER_NOT_FOUND(404, HttpStatus.NOT_FOUND, "사용자를 찾을 수 없습니다."),
    USER_ALREADY_EXISTS(409, HttpStatus.CONFLICT, "이미 존재하는 사용자입니다."),
    INVALID_EMAIL(400, HttpStatus.BAD_REQUEST, "이메일 형식이 올바르지 않습니다."),
    USER_EMAIL_NOT_BLANK(400, HttpStatus.BAD_REQUEST, "이메일은 공백일 수 없습니다."),
    USER_NAME_LENGTH(400, HttpStatus.BAD_REQUEST, "이름은 1자 이상 20자 이하여야 합니다."),
    USER_NICKNAME_LENGTH(400, HttpStatus.BAD_REQUEST, "닉네임은 1자 이상 20자 이하여야 합니다."),
    NOT_FOUND_ROLE(404, HttpStatus.NOT_FOUND, "일치하는 유저 권한을 찾을 수 없습니다"),
    UNSUPPORTED_LOGIN_TYPE(400, HttpStatus.BAD_REQUEST, "지원하지 않는 로그인 방식입니다."),
    OAUTH2_LOGIN_FAILED(401, HttpStatus.UNAUTHORIZED, "소셜 로그인에 실패했습니다."),
    OAUTH2_REDIRECT_NOT_ALLOWED(400, HttpStatus.BAD_REQUEST, "허용되지 않은 로그인 복귀 주소입니다."),
    OAUTH2_PROFILE_INCOMPLETE(400, HttpStatus.BAD_REQUEST, "로그인 제공자가 이메일이나 계정 식별자를 주지 않았습니다."),
    EMAIL_REGISTERED_WITH_OTHER_LOGIN(409, HttpStatus.CONFLICT, "이미 다른 방법으로 가입한 이메일입니다."),
    LOGIN_CODE_INVALID(401, HttpStatus.UNAUTHORIZED, "로그인 코드가 틀렸거나 이미 썼거나 시간이 지났습니다."),
    OAUTH2_PKCE_REQUIRED(400, HttpStatus.BAD_REQUEST, "앱 로그인에는 S256 code_challenge 가 필요합니다."),
    ACCOUNT_LINK_NOT_ALLOWED(409, HttpStatus.CONFLICT, "기기 계정만 소셜 계정으로 바꿀 수 있습니다."),
    APPLE_IDENTITY_INVALID(401, HttpStatus.UNAUTHORIZED, "Apple 로그인 정보를 확인하지 못했습니다."),
    APPLE_KEYS_UNAVAILABLE(503, HttpStatus.SERVICE_UNAVAILABLE, "Apple 서버에 연결하지 못했습니다. 잠시 뒤 다시 시도해 주세요."),


    // jwt
    JWT_NOT_FOUND(2000, HttpStatus.UNAUTHORIZED, "토큰을 찾을 수 없습니다."),
    JWT_INVALID_SIGN(2001, HttpStatus.UNAUTHORIZED, "잘못된 서명"),
    JWT_EXPIRED(2002, HttpStatus.UNAUTHORIZED, "만료된 토큰"),
    JWT_UNSUPPORTED(2003, HttpStatus.UNAUTHORIZED, "지원되지 않는 토큰"),
    JWT_INVALID(2004, HttpStatus.UNAUTHORIZED, "올바르지 않은 토큰"),
    JWT_PROCESS_ERROR(2005, HttpStatus.INTERNAL_SERVER_ERROR, "토큰 처리 에러"),
    USER_WITHDRAWN(2006, HttpStatus.UNAUTHORIZED, "탈퇴한 회원입니다."),

    // accountBook
    ACCOUNT_BOOK_NOT_FOUND(404, HttpStatus.NOT_FOUND, "가계부 데이터를 찾을 수 없습니다."),
    ACCOUNT_BOOK_FORBIDDEN(403, HttpStatus.FORBIDDEN, "데이터에 접근 권한이 없습니다."),
    ACCOUNT_BOOK_CAPTURE_DELETED(410, HttpStatus.GONE, "사용자가 지운 자동기록입니다."),
    ACCOUNT_BOOK_CAPTURE_AMBIGUOUS(409, HttpStatus.CONFLICT, "취소할 거래를 하나로 정할 수 없습니다."),

    // category
    CATEGORY_NOT_FOUND(404, HttpStatus.NOT_FOUND, "카테고리를 찾을 수 없습니다."),
    CATEGORY_BOOK_FORBIDDEN(403, HttpStatus.FORBIDDEN, "데이터에 접근 권한이 없습니다."),
    CATEGORY_TYPE_IMMUTABLE(400, HttpStatus.BAD_REQUEST, "카테고리의 수입·지출 구분은 바꿀 수 없습니다."),

    // budget
    BUDGET_NOT_FOUND(404, HttpStatus.NOT_FOUND, "예산 데이터를 찾을 수 없습니다."),
    BUDGET_FORBIDDEN(403, HttpStatus.FORBIDDEN, "데이터에 접근 권한이 없습니다."),

    // paymentMethod
    PAYMENT_METHOD_NOT_FOUND(404, HttpStatus.NOT_FOUND, "결제수단을 찾을 수 없습니다."),
    PAYMENT_METHOD_FORBIDDEN(403, HttpStatus.FORBIDDEN, "데이터에 접근 권한이 없습니다."),
    PAYMENT_METHOD_ALIAS_DUPLICATED(409, HttpStatus.CONFLICT, "이미 다른 결제수단에 연결된 카드입니다."),
    PAYMENT_METHOD_BILLING_DAY_NOT_ALLOWED(400, HttpStatus.BAD_REQUEST, "카드가 아니면 결제일을 둘 수 없습니다."),
    PAYMENT_METHOD_INVALID_BILLING_DAY(400, HttpStatus.BAD_REQUEST, "결제일은 1일에서 31일 사이여야 합니다."),

    // asset
    ASSET_NOT_FOUND(404, HttpStatus.NOT_FOUND, "자산을 찾을 수 없습니다."),
    ASSET_FORBIDDEN(403, HttpStatus.FORBIDDEN, "데이터에 접근 권한이 없습니다."),
    ASSET_INVALID_AMOUNT(400, HttpStatus.BAD_REQUEST, "자산 금액은 0원 이상이어야 합니다."),

    // recurring
    RECURRING_NOT_FOUND(404, HttpStatus.NOT_FOUND, "고정지출을 찾을 수 없습니다."),
    RECURRING_FORBIDDEN(403, HttpStatus.FORBIDDEN, "데이터에 접근 권한이 없습니다."),
    RECURRING_INVALID_CYCLE_DAY(400, HttpStatus.BAD_REQUEST, "결제 주기일은 1일에서 31일 사이여야 합니다."),
    RECURRING_INVALID_REMIND_DAYS(400, HttpStatus.BAD_REQUEST, "알림은 결제일 0일에서 14일 전 사이여야 합니다."),

    // mission
    MISSION_NOT_FOUND(404, HttpStatus.NOT_FOUND, "미션을 찾을 수 없습니다."),
    MISSION_FORBIDDEN(403, HttpStatus.FORBIDDEN, "데이터에 접근 권한이 없습니다."),
    MISSION_ALREADY_STARTED(409, HttpStatus.CONFLICT, "이미 진행 중인 미션입니다."),
    MISSION_INVALID_TARGET(400, HttpStatus.BAD_REQUEST, "목표는 1 이상이어야 합니다."),
    MISSION_INVALID_STARTED_ON(400, HttpStatus.BAD_REQUEST, "시작일은 오늘보다 뒤일 수 없습니다."),
    MISSION_MARK_INVALID_KEY(400, HttpStatus.BAD_REQUEST, "확인한 날은 yyyy-MM-dd 여야 합니다."),
    MISSION_REMINDER_INVALID_HOUR(400, HttpStatus.BAD_REQUEST, "알림 시각은 0시에서 23시 사이여야 합니다."),

    // notification
    DEVICE_TOKEN_FORBIDDEN(403, HttpStatus.FORBIDDEN, "데이터에 접근 권한이 없습니다."),

    // surplus
    SURPLUS_INVALID_MONTHS(400, HttpStatus.BAD_REQUEST, "조회 기간은 1개월에서 12개월 사이여야 합니다."),

    // investProfile
    INVEST_PROFILE_NOT_FOUND(404, HttpStatus.NOT_FOUND, "내 조건을 찾을 수 없습니다."),
    INVEST_PROFILE_INVALID_BIRTH_YEAR(400, HttpStatus.BAD_REQUEST, "태어난 해는 1900년에서 올해 사이여야 합니다."),
    INVEST_PROFILE_INVALID_SALARY(400, HttpStatus.BAD_REQUEST, "연 소득은 0원에서 100억원 사이여야 합니다."),

    // savingsPlan
    SAVINGS_PLAN_INVALID_EMERGENCY_MONTHS(400, HttpStatus.BAD_REQUEST, "비상금 목표는 1개월에서 12개월 사이여야 합니다."),
    SAVINGS_PLAN_INVALID_EMERGENCY_SAVED(400, HttpStatus.BAD_REQUEST, "모아 둔 비상금은 0원 이상이어야 합니다."),
    SAVINGS_PLAN_INVALID_PENSION_PAID(400, HttpStatus.BAD_REQUEST, "연금 납입액은 0원에서 1,800만원 사이여야 합니다."),
    SAVINGS_PLAN_INVALID_ALLOCATION(400, HttpStatus.BAD_REQUEST, "배분 항목의 상품 코드·이름은 40자 이하, 금액은 0원 이상이어야 합니다."),
    SAVINGS_PLAN_TOO_MANY_ALLOCATIONS(400, HttpStatus.BAD_REQUEST, "배분 항목은 20개까지 둘 수 있습니다."),
    SAVINGS_PLAN_DUPLICATED_PRODUCT(400, HttpStatus.BAD_REQUEST, "같은 상품을 두 번 배분할 수 없습니다."),
    SAVINGS_PLAN_UNKNOWN_PRODUCT(400, HttpStatus.BAD_REQUEST, "목록에 없는 상품은 배분할 수 없습니다."),

    // shareGroup
    SHARE_GROUP_NOT_FOUND(404, HttpStatus.NOT_FOUND, "공유 그룹을 찾을 수 없습니다."),
    SHARE_GROUP_ADMIN_ONLY(403, HttpStatus.FORBIDDEN, "그룹 관리자만 할 수 있습니다."),
    SHARE_GROUP_FULL(409, HttpStatus.CONFLICT, "그룹은 10명까지 함께할 수 있습니다."),
    SHARE_GROUP_MEMBER_NOT_FOUND(404, HttpStatus.NOT_FOUND, "그룹 멤버를 찾을 수 없습니다."),
    SHARE_GROUP_CANNOT_KICK_SELF(400, HttpStatus.BAD_REQUEST, "자기 자신은 내보낼 수 없습니다. 그룹 나가기를 이용해 주세요."),
    SHARE_GROUP_TRANSFER_NOT_PROVEN(400, HttpStatus.BAD_REQUEST, "게스트 본인 확인이 되지 않아 그룹을 옮기지 못했습니다."),
    SHARE_INVITE_NOT_FOUND(404, HttpStatus.NOT_FOUND, "초대 링크를 찾을 수 없습니다."),
    SHARE_INVITE_EXPIRED(410, HttpStatus.GONE, "기간이 지난 초대 링크입니다."),
    SHARE_INVITE_REVOKED(410, HttpStatus.GONE, "관리자가 끊은 초대 링크입니다."),
    RECORD_SHARE_NEEDS_REVIEW(409, HttpStatus.CONFLICT, "확인이 필요한 기록은 확인한 뒤에 공유할 수 있습니다."),
    GROUP_BUDGET_INVALID_AMOUNT(400, HttpStatus.BAD_REQUEST, "그룹 예산은 1원 이상이어야 합니다."),

    // investProduct
    INVEST_PRODUCT_NOT_FOUND(404, HttpStatus.NOT_FOUND, "투자 상품을 찾을 수 없습니다."),

    // policyProduct
    POLICY_PRODUCT_NOT_FOUND(404, HttpStatus.NOT_FOUND, "정책 상품을 찾을 수 없습니다."),

    INVALID_PASSWORD(401, HttpStatus.UNAUTHORIZED, "비밀번호가 일치하지 않습니다."),
    ;
    private final Integer code;
    private final HttpStatus httpStatus;
    private final String message;

    ResultCode(Integer code, HttpStatus httpStatus, String message) {
        this.code = code;
        this.httpStatus = httpStatus;
        this.message = message;
    }

    public String getMessage(Throwable e) {
        return this.getMessage(this.getMessage() + " - " + e.getMessage());
    }

    public String getMessage(String message) {
        return Optional.ofNullable(message)
                .filter(Predicate.not(String::isBlank))
                .orElse(this.getMessage());
    }

    @Override
    public String toString() {
        return String.format("%s (%d)", this.name(), this.getCode());
    }

}
