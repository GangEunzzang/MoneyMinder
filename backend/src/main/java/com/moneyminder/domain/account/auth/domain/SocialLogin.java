package com.moneyminder.domain.account.auth.domain;

import com.moneyminder.domain.account.auth.domain.type.AccountLink;

/**
 * pendingLink 가 있으면 기기 계정은 아직 그대로다. 로그인을 시작한 폰임을 확인한 뒤에 바꾼다.
 */
public record SocialLogin(
        AuthUser user,
        AccountLink link,
        SocialProfile pendingLink
) {

    public static SocialLogin of(AuthUser user, AccountLink link) {
        return new SocialLogin(user, link, null);
    }

    public static SocialLogin linkLater(AuthUser deviceUser, SocialProfile profile) {
        return new SocialLogin(deviceUser, AccountLink.LINKED, profile);
    }
}
