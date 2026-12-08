package com.moneyminder.domain.account.auth.adapter.in.web.dto;

import com.moneyminder.domain.account.auth.domain.AppleLogin;
import com.moneyminder.domain.account.auth.domain.type.AccountLink;
import java.util.Locale;

/**
 * link 는 다른 제공자의 복귀 주소에 붙는 값과 같다. 연결을 시도하지 않았거나 표가 무시됐으면 null.
 */
public record AppleLoginRes(
        String accessToken,
        String refreshToken,
        String link
) {

    public static AppleLoginRes from(AppleLogin login) {
        String link = login.link() == AccountLink.NONE ? null : login.link().name().toLowerCase(Locale.ROOT);

        return new AppleLoginRes(login.token().accessToken(), login.token().refreshToken(), link);
    }
}
