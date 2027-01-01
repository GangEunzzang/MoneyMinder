package com.moneyminder.domain.account.auth.domain;

import com.moneyminder.domain.account.auth.domain.type.OAuthProvider;

/**
 * 제공자가 알려 준 사람. 이메일이나 식별자가 비었는지는 가입을 맡은 회원 쪽이 판정한다.
 */
public record SocialProfile(
        String email,
        String name,
        OAuthProvider provider,
        String providerId
) {
}
