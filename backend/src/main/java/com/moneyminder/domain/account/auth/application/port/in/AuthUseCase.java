package com.moneyminder.domain.account.auth.application.port.in;

import com.moneyminder.domain.account.auth.domain.SocialLogin;
import com.moneyminder.domain.account.auth.domain.SocialProfile;
import com.moneyminder.domain.account.auth.domain.TokenInfo;
import java.util.Optional;

public interface AuthUseCase {

    TokenInfo login(String email, String rawPassword);

    TokenInfo reissueToken(String refreshToken);

    void logout(Long userId, String refreshToken);

    String issueLoginCode(SocialLogin login, String codeChallenge);

    TokenInfo exchangeLoginCode(String code, String codeVerifier);

    String issueLinkTicket(Long userId);

    Optional<Long> consumeLinkTicket(String ticket);

    /** 이 요청이 로그인을 시작한 폰의 것임이 이미 확인됐을 때만 부른다. 기기 계정을 바로 잇는다. */
    SocialLogin loginSocial(SocialProfile profile, String linkTicket);

    /** 콜백은 누구의 브라우저에서나 올 수 있다. 기기 계정은 코드를 바꿀 때 잇는다. */
    SocialLogin startSocialLogin(SocialProfile profile, String linkTicket);
}
