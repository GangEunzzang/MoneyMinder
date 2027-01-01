package com.moneyminder.domain.account.auth.application.port.out;

import com.moneyminder.domain.account.auth.domain.AuthUser;
import com.moneyminder.domain.account.auth.domain.AuthenticatedUser;
import java.util.Optional;

/**
 * 읽을 수 없는 토큰은 만료 · 서명 · 형식에 맞는 JWT_* 로 거절한다.
 */
public interface TokenCodec {

    String issueAccess(AuthUser user);

    String issueRefresh(String loginId);

    AuthenticatedUser readAccess(String accessToken);

    /** 로그인 번호가 없는 토큰이면 빈 값이다. */
    Optional<String> readLoginId(String refreshToken);
}
