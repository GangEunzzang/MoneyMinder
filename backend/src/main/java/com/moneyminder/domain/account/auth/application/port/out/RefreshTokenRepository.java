package com.moneyminder.domain.account.auth.application.port.out;

import com.moneyminder.domain.account.auth.domain.RefreshToken;
import java.util.Optional;

public interface RefreshTokenRepository {

    Optional<RefreshToken> findByLoginId(String loginId);

    RefreshToken save(RefreshToken refreshToken);

    /**
     * 지금 토큰이면 next 로 바꾸고 next 를 돌려준다. 직전 토큰이면 응답을 잃은 폰이므로 지금 토큰을 다시 돌려준다.
     * 그보다 옛것이면 새어 나간 토큰으로 보고 로그인을 끝내며 빈 값을 돌려준다.
     */
    Optional<String> rotate(String loginId, String presented, String next);

    /** 로그인 단위로 저장하기 전에 발급한 토큰을 옮겨 담는다. */
    void adoptLegacy(String loginId, String tokenValue);

    void delete(RefreshToken refreshToken);

    void deleteAllByUserId(Long userId);

    void deleteAllInBatch();
}
