package com.moneyminder.domain.account.auth;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.moneyminder.AuthUsers;
import com.moneyminder.domain.account.auth.adapter.out.jwt.JwtTokenCodec;
import com.moneyminder.domain.account.auth.adapter.out.jwt.TokenProperties;
import com.moneyminder.domain.account.auth.adapter.out.persistence.redis.repository.RefreshTokenRedisRepository;
import com.moneyminder.domain.account.auth.application.port.out.RefreshTokenRepository;
import com.moneyminder.domain.account.auth.application.service.AuthService;
import com.moneyminder.domain.account.auth.application.service.TokenService;
import com.moneyminder.domain.account.auth.domain.RefreshToken;
import com.moneyminder.domain.account.auth.domain.TokenInfo;
import com.moneyminder.domain.account.user.adapter.out.persistence.repository.UserJpaRepository;
import com.moneyminder.domain.account.user.application.port.out.UserRepository;
import com.moneyminder.domain.account.user.domain.User;
import com.moneyminder.domain.account.user.domain.type.SocialType;
import com.moneyminder.global.exception.BaseException;
import com.moneyminder.global.exception.ResultCode;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.SignatureAlgorithm;
import io.jsonwebtoken.io.Decoders;
import io.jsonwebtoken.security.Keys;
import java.time.Instant;
import java.util.Date;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.TimeUnit;
import java.util.stream.Collectors;
import java.util.stream.IntStream;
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
    private TokenService tokenService;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private UserJpaRepository userJpaRepository;

    @Autowired
    private RefreshTokenRepository refreshTokenRepository;

    @Autowired
    private RefreshTokenRedisRepository refreshTokenRedisRepository;

    @Autowired
    private StringRedisTemplate redisTemplate;

    @Autowired
    private TokenProperties tokenProperties;

    private User user;
    private TokenInfo issued;

    @BeforeEach
    void setUp() {
        userJpaRepository.deleteAllInBatch();
        refreshTokenRedisRepository.deleteAll();

        user = userRepository.save(User.socialCreate(EMAIL, "테스터", SocialType.GOOGLE, "provider-id"));
        issued = tokenService.generateToken(AuthUsers.from(user));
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
            tokenService.generateToken(AuthUsers.from(other));

            TokenInfo reissued = authService.reissueToken(issued.refreshToken());

            assertThat(tokenService.authenticate(reissued.accessToken()).userId()).isEqualTo(user.getId());
            assertThat(저장된_로그인(reissued.refreshToken()).getUserId()).isEqualTo(user.getId());
        }

        @DisplayName("토큰의 주인이 사라졌으면 재발급하지 않는다.")
        @Test
        void whenOwnerGone_thenRejected() {
            userJpaRepository.deleteAllInBatch();

            assertThatThrownBy(() -> authService.reissueToken(issued.refreshToken()))
                    .isInstanceOf(BaseException.class)
                    .hasMessage(ResultCode.USER_NOT_FOUND.getMessage());
        }

        /** 서버는 토큰을 바꿨는데 응답이 폰에 닿지 못했다. 폰은 옛 토큰으로 다시 물을 수밖에 없다. */
        @DisplayName("재발급 응답을 잃은 폰이 옛 토큰으로 다시 물으면 바꿔 둔 토큰을 준다.")
        @Test
        void whenReplyLost_thenSameTokenAgain() {
            TokenInfo lost = authService.reissueToken(issued.refreshToken());

            TokenInfo retried = authService.reissueToken(issued.refreshToken());

            assertThat(retried.refreshToken()).isEqualTo(lost.refreshToken());
            assertThat(authService.reissueToken(retried.refreshToken()).refreshToken()).isNotBlank();
        }

        @DisplayName("새 토큰을 쓴 뒤에 그 전 토큰이 다시 오면 새어 나간 것으로 보고 그 로그인만 끝낸다.")
        @Test
        void whenReusedAfterNextUsed_thenLoginEnds() {
            TokenInfo otherPhone = tokenService.generateToken(AuthUsers.from(user));
            TokenInfo second = authService.reissueToken(issued.refreshToken());
            TokenInfo third = authService.reissueToken(second.refreshToken());

            assertThatThrownBy(() -> authService.reissueToken(issued.refreshToken()))
                    .hasMessage(ResultCode.JWT_INVALID.getMessage());
            assertThatThrownBy(() -> authService.reissueToken(third.refreshToken()))
                    .hasMessage(ResultCode.JWT_INVALID.getMessage());
            assertThat(authService.reissueToken(otherPhone.refreshToken()).refreshToken()).isNotBlank();
        }

        @DisplayName("같은 토큰이 동시에 여러 번 와도 모두 같은 새 토큰을 받는다.")
        @Test
        void whenConcurrent_thenOneNextToken() {
            Set<String> next = IntStream.range(0, 16).parallel()
                    .mapToObj(i -> authService.reissueToken(issued.refreshToken()).refreshToken())
                    .collect(Collectors.toSet());

            assertThat(next).hasSize(1).doesNotContain(issued.refreshToken());
        }

        @DisplayName("재발급 응답을 잃은 폰이 옛 토큰으로 로그아웃해도 바꿔 둔 토큰까지 끝난다.")
        @Test
        void whenLogoutWithPrevious_thenLoginEnds() {
            TokenInfo lost = authService.reissueToken(issued.refreshToken());

            authService.logout(user.getId(), issued.refreshToken());

            assertThatThrownBy(() -> authService.reissueToken(lost.refreshToken()))
                    .hasMessage(ResultCode.JWT_INVALID.getMessage());
        }

        @DisplayName("읽을 수 없는 토큰으로 로그아웃해도 오류가 나지 않는다.")
        @Test
        void whenLogoutWithBroken_thenIgnored() {
            assertThatCode(() -> authService.logout(user.getId(), "not.a.jwt")).doesNotThrowAnyException();
        }

        @DisplayName("로그인 단위로 저장하기 전에 받은 토큰도 이어서 쓰고, 응답을 잃어도 된다.")
        @Test
        void whenLegacyToken_thenAdopted() {
            String legacy = 예전_토큰();
            redisTemplate.opsForHash().put("RefreshToken:" + legacy, "userId", String.valueOf(user.getId()));

            TokenInfo first = authService.reissueToken(legacy);

            assertThat(authService.reissueToken(legacy).refreshToken()).isEqualTo(first.refreshToken());
            assertThat(authService.reissueToken(first.refreshToken()).refreshToken()).isNotBlank();
            assertThat(redisTemplate.hasKey("RefreshToken:" + legacy)).isFalse();
        }

        private String 예전_토큰() {
            return Jwts.builder()
                    .setId(UUID.randomUUID().toString())
                    .setSubject(JwtTokenCodec.REFRESH_TOKEN_SUBJECT)
                    .setExpiration(Date.from(Instant.now().plusSeconds(600)))
                    .signWith(Keys.hmacShaKeyFor(Decoders.BASE64.decode(tokenProperties.getSecretKey())),
                            SignatureAlgorithm.HS256)
                    .compact();
        }

        @DisplayName("저장된 적 없는 토큰으로는 재발급하지 못한다.")
        @Test
        void whenUnknownToken_thenRejected() {
            String strayToken = tokenService.generateToken(AuthUsers.from(userRepository.save(
                            User.socialCreate("stranger@moneyminder.com", "낯선이", SocialType.NAVER, "provider-id"))))
                    .refreshToken();
            refreshTokenRepository.delete(저장된_로그인(strayToken));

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

            TokenInfo otherToken = tokenService.generateToken(AuthUsers.from(other));

            assertThat(otherToken.refreshToken()).isNotEqualTo(issued.refreshToken());
        }

        @DisplayName("같은 사용자가 연달아 발급받아도 리프레시 토큰은 서로 다르다.")
        @Test
        void whenSameUserTwice_thenTokensDiffer() {

            assertThat(tokenService.generateToken(AuthUsers.from(user)).refreshToken())
                    .isNotEqualTo(tokenService.generateToken(AuthUsers.from(user)).refreshToken());
        }
    }

    @Nested
    class 저장 {

        @DisplayName("토큰을 발급하면 리프레시 토큰이 저장된다.")
        @Test
        void whenIssued_thenRefreshTokenStored() {
            RefreshToken stored = 저장된_로그인(issued.refreshToken());

            assertThat(stored.getUserId()).isEqualTo(user.getId());
            assertThat(stored.getTokenValue().equals(issued.refreshToken())).isTrue();
        }

        @DisplayName("저장된 리프레시 토큰은 설정한 만료 시간만큼만 산다.")
        @Test
        void whenIssued_thenExpiresWithConfiguredExpiry() {
            Long ttlSeconds = redisTemplate.getExpire(
                    "RefreshLogin:" + 저장된_로그인(issued.refreshToken()).getLoginId(), TimeUnit.SECONDS);
            long configuredSeconds = TimeUnit.MILLISECONDS.toSeconds(tokenProperties.getRefreshTokenExpiry());

            assertThat(ttlSeconds).isBetween(configuredSeconds - 60, configuredSeconds);
        }
    }

    private RefreshToken 저장된_로그인(String tokenValue) {
        String loginId = Jwts.parserBuilder()
                .setSigningKey(Decoders.BASE64.decode(tokenProperties.getSecretKey())).build()
                .parseClaimsJws(tokenValue).getBody().get(JwtTokenCodec.LOGIN_ID_KEY, String.class);

        return refreshTokenRepository.findByLoginId(loginId).filter(stored -> stored.getTokenValue().equals(tokenValue)).orElseThrow();
    }
}
