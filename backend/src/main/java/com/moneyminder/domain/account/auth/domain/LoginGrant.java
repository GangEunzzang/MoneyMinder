package com.moneyminder.domain.account.auth.domain;

/**
 * 일회용 코드가 가리키는 것. 이미 가입된 회원이거나, 기기 계정에 붙이려고 가입을 미뤄 둔 소셜 계정이다.
 * 계정을 붙이는 일은 코드를 바꿔 가는 순간에 한다 — 로그인을 시작한 기기만 난수를 알고 있어서다.
 */
public record LoginGrant(
        Long userId,
        String codeChallenge,
        SocialProfile pendingProfile,
        Long linkUserId
) {

    public static LoginGrant forUser(Long userId, String codeChallenge) {
        return new LoginGrant(userId, codeChallenge, null, null);
    }

    public static LoginGrant forLink(SocialProfile profile, Long linkUserId, String codeChallenge) {
        return new LoginGrant(null, codeChallenge, profile, linkUserId);
    }

    public boolean accepts(String codeVerifier) {
        return codeChallenge == null || CodeChallenge.matches(codeChallenge, codeVerifier);
    }

    public boolean waitsForLink() {
        return pendingProfile != null;
    }
}
