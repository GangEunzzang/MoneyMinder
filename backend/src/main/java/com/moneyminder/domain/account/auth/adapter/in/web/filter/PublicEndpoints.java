package com.moneyminder.domain.account.auth.adapter.in.web.filter;

import java.util.stream.Stream;
import org.springframework.security.web.util.matcher.AntPathRequestMatcher;
import org.springframework.security.web.util.matcher.OrRequestMatcher;
import org.springframework.security.web.util.matcher.RequestMatcher;

/**
 * 토큰 없이 부를 수 있는 주소. 접근 허용과 토큰 검사가 같은 목록을 봐야 한쪽만 고쳐져 인증이 뚫리지 않는다.
 */
public final class PublicEndpoints {

    public static final RequestMatcher MATCHER = new OrRequestMatcher(Stream.of(
                    "/login/oauth2/code/*",
                    "/health/**",
                    "/actuator/health",
                    "/api/v1/auth/reissue",
                    "/api/v1/auth/exchange",
                    "/api/v1/auth/apple",
                    "/api/v1/auth/providers",
                    "/api/v1/users/signup",
                    "/api/v1/users/login",
                    "/api/v1/app-versions/check")
            .<RequestMatcher>map(AntPathRequestMatcher::antMatcher)
            .toList());

    private PublicEndpoints() {
    }
}
