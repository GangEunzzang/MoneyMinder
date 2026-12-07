package com.moneyminder.domain.account.auth;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.moneyminder.AuthUsers;
import com.moneyminder.domain.account.auth.application.port.out.RefreshTokenRepository;
import com.moneyminder.domain.account.auth.application.service.AuthService;
import com.moneyminder.domain.account.auth.application.service.JwtProvider;
import com.moneyminder.domain.account.auth.domain.RefreshToken;
import com.moneyminder.domain.account.auth.domain.TokenInfo;
import com.moneyminder.domain.account.auth.properties.TokenProperties;
import com.moneyminder.domain.account.user.application.port.out.UserRepository;
import com.moneyminder.domain.account.user.domain.User;
import com.moneyminder.domain.account.user.domain.type.SocialType;
import com.moneyminder.global.exception.BaseException;
import com.moneyminder.global.exception.ResultCode;
import java.util.concurrent.TimeUnit;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.data.redis.core.StringRedisTemplate;

@SpringBootTest
class AuthServiceTest {

    private static final String EMAIL = "auth-service-test@moneyminder.com";

    @Autowired
    private AuthService authService;

    @Autowired
    private JwtProvider jwtProvider;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private RefreshTokenRepository refreshTokenRepository;

    @Autowired
    private StringRedisTemplate redisTemplate;

    @Autowired
    private TokenProperties tokenProperties;

    private User user;
    private TokenInfo issued;

    @BeforeEach
    void setUp() {
        userRepository.deleteAllInBatch();
        refreshTokenRepository.deleteAllInBatch();

        user = userRepository.save(User.socialCreate(EMAIL, "테스터", SocialType.GOOGLE, "provider-id"));
        issued = jwtProvider.generateToken(AuthUsers.from(user));
    }

    @Nested
    class 재발급 {

        @DisplayName("리프레시 토큰으로 새 토큰을 받는다.")
        @Test
        void whenValidRefreshToken_thenReissue() {
            TokenInfo reissued = authService.reissueToken(issued.refreshToken());

            assertThat(reissued.accessToken()).isNotBlank();
            assertThat(reissued.refreshToken()).isNotBlank();
        }

        @DisplayName("재발급된 액세스 토큰은 같은 사용자 식별자를 가리킨다.")
        @Test
        void whenReissue_thenSameUserId() {
            User other = userRepository.save(
                    User.socialCreate("other@moneyminder.com", "다른사람", SocialType.KAKAO, "provider-id"));
            jwtProvider.generateToken(AuthUsers.from(other));

            TokenInfo reissued = authService.reissueToken(issued.refreshToken());

            assertThat(jwtProvider.getAuthentication(reissued.accessToken()).getPrincipal()).isEqualTo(user.getId());
            assertThat(refreshTokenRepository.findByTokenValue(reissued.refreshToken()).orElseThrow().getUserId())
                    .isEqualTo(user.getId());
        }

        @DisplayName("토큰의 주인이 사라졌으면 재발급하지 않는다.")
        @Test
        void whenOwnerGone_thenRejected() {
            userRepository.deleteAllInBatch();

            assertThatThrownBy(() -> authService.reissueToken(issued.refreshToken()))
                    .isInstanceOf(BaseException.class)
                    .hasMessage(ResultCode.USER_NOT_FOUND.getMessage());
        }

        /**
         * 쓰고 난 리프레시 토큰이 살아 있으면 탈취당한 토큰으로 계속 재발급할 수 있다.
         */
        @DisplayName("쓴 리프레시 토큰은 다시 쓸 수 없다.")
        @Test
        void whenReused_thenRejected() {
            String usedToken = issued.refreshToken();
            authService.reissueToken(usedToken);

            assertThatThrownBy(() -> authService.reissueToken(usedToken))
                    .isInstanceOf(BaseException.class);
        }

        @DisplayName("저장된 적 없는 토큰으로는 재발급하지 못한다.")
        @Test
        void whenUnknownToken_thenRejected() {
            String strayToken = jwtProvider.generateToken(AuthUsers.from(userRepository.save(
                            User.socialCreate("stranger@moneyminder.com", "낯선이", SocialType.NAVER, "provider-id"))))
                    .refreshToken();
            refreshTokenRepository.findByTokenValue(strayToken).ifPresent(refreshTokenRepository::delete);

            assertThatThrownBy(() -> authService.reissueToken(strayToken))
                    .isInstanceOf(BaseException.class);
        }

        @DisplayName("형식이 아닌 문자열은 재발급 요청으로 받지 않는다.")
        @Test
        void whenMalformed_thenRejected() {
            assertThatThrownBy(() -> authService.reissueToken("not.a.jwt"))
                    .isInstanceOf(BaseException.class);
        }
    }

    @Nested
    class 고유성 {

        /**
         * 토큰이 사용자와 무관한 값이면 Redis 키(토큰값)가 겹쳐 서로의 항목을 덮어쓴다.
         * 남의 토큰으로 내 계정 액세스 토큰이 나올 수 있다.
         */
        @DisplayName("다른 사용자가 같은 시각에 발급받아도 리프레시 토큰은 서로 다르다.")
        @Test
        void whenDifferentUsersAtSameMoment_thenTokensDiffer() {
            User other = userRepository.save(
                    User.socialCreate("other@moneyminder.com", "다른사람", SocialType.KAKAO, "provider-id"));

            TokenInfo otherToken = jwtProvider.generateToken(AuthUsers.from(other));

            assertThat(otherToken.refreshToken()).isNotEqualTo(issued.refreshToken());
        }

        @DisplayName("같은 사용자가 연달아 발급받아도 리프레시 토큰은 서로 다르다.")
        @Test
        void whenSameUserTwice_thenTokensDiffer() {

            assertThat(jwtProvider.generateToken(AuthUsers.from(user)).refreshToken())
                    .isNotEqualTo(jwtProvider.generateToken(AuthUsers.from(user)).refreshToken());
        }
    }

    @Nested
    class 저장 {

        @DisplayName("토큰을 발급하면 리프레시 토큰이 저장된다.")
        @Test
        void whenIssued_thenRefreshTokenStored() {
            RefreshToken stored = refreshTokenRepository.findByTokenValue(issued.refreshToken()).orElseThrow();

            assertThat(stored.getUserId()).isEqualTo(user.getId());
            assertThat(stored.matches(issued.refreshToken())).isTrue();
        }

        @DisplayName("저장된 리프레시 토큰은 설정한 만료 시간만큼만 산다.")
        @Test
        void whenIssued_thenExpiresWithConfiguredExpiry() {
            Long ttlSeconds = redisTemplate.getExpire("RefreshToken:" + issued.refreshToken(), TimeUnit.SECONDS);
            long configuredSeconds = TimeUnit.MILLISECONDS.toSeconds(tokenProperties.getRefreshTokenExpiry());

            assertThat(ttlSeconds).isBetween(configuredSeconds - 60, configuredSeconds);
        }
    }
}
