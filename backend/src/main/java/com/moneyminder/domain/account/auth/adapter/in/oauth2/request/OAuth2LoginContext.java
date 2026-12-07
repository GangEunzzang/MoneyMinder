package com.moneyminder.domain.account.auth.adapter.in.oauth2.request;

import jakarta.servlet.http.HttpServletRequest;
import java.util.Optional;
import org.springframework.security.oauth2.core.endpoint.OAuth2AuthorizationRequest;
import org.springframework.web.context.request.RequestContextHolder;
import org.springframework.web.context.request.ServletRequestAttributes;

/**
 * 로그인을 시작할 때 받은 앱 쪽 값은 세션이 아니라 인가 요청에 실려 Redis 를 거쳐 콜백까지 간다.
 */
public final class OAuth2LoginContext {

    public static final String AUTHORIZATION_BASE_URI = "/oauth2/authorization";

    public static final String FRONTEND_REDIRECT_URI = "frontend_redirect_uri";
    public static final String CODE_CHALLENGE = "code_challenge";
    public static final String CODE_CHALLENGE_METHOD = "code_challenge_method";
    public static final String LINK_TICKET = "link_ticket";

    // 제공자 쪽 PKCE 속성(code_verifier 등)과 섞이지 않게 앱 쪽 확인값은 이름을 따로 쓴다
    public static final String APP_CODE_CHALLENGE = "app_code_challenge";

    private static final String REMOVED_REQUEST = OAuth2LoginContext.class.getName() + ".REMOVED_REQUEST";

    private OAuth2LoginContext() {
    }

    public static void stash(HttpServletRequest request, OAuth2AuthorizationRequest authorizationRequest) {
        request.setAttribute(REMOVED_REQUEST, authorizationRequest);
    }

    public static String frontendRedirectUri(HttpServletRequest request) {
        return attributeOf(request, FRONTEND_REDIRECT_URI);
    }

    public static String codeChallenge(HttpServletRequest request) {
        return attributeOf(request, APP_CODE_CHALLENGE);
    }

    public static String currentLinkTicket() {
        if (RequestContextHolder.getRequestAttributes() instanceof ServletRequestAttributes attributes) {
            return attributeOf(attributes.getRequest(), LINK_TICKET);
        }

        return null;
    }

    private static String attributeOf(HttpServletRequest request, String name) {
        return Optional.ofNullable(request.getAttribute(REMOVED_REQUEST))
                .filter(OAuth2AuthorizationRequest.class::isInstance)
                .map(OAuth2AuthorizationRequest.class::cast)
                .map(authorizationRequest -> authorizationRequest.<Object>getAttribute(name))
                .map(String::valueOf)
                .orElse(null);
    }
}
