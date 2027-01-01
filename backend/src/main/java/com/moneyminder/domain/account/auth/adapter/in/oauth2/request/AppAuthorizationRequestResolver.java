package com.moneyminder.domain.account.auth.adapter.in.oauth2.request;

import jakarta.servlet.http.HttpServletRequest;
import java.util.Map;
import org.springframework.security.oauth2.client.registration.ClientRegistrationRepository;
import org.springframework.security.oauth2.client.web.DefaultOAuth2AuthorizationRequestResolver;
import org.springframework.security.oauth2.client.web.OAuth2AuthorizationRequestResolver;
import org.springframework.security.oauth2.core.endpoint.OAuth2AuthorizationRequest;
import org.springframework.security.web.util.matcher.AntPathRequestMatcher;
import org.springframework.stereotype.Component;

@Component
public class AppAuthorizationRequestResolver implements OAuth2AuthorizationRequestResolver {

    private static final String REGISTRATION_ID = "registrationId";
    private static final AntPathRequestMatcher AUTHORIZATION_REQUEST =
            new AntPathRequestMatcher(OAuth2LoginContext.AUTHORIZATION_BASE_URI + "/{" + REGISTRATION_ID + "}");

    private final ClientRegistrationRepository clientRegistrationRepository;
    private final OAuth2AuthorizationRequestResolver delegate;

    public AppAuthorizationRequestResolver(ClientRegistrationRepository clientRegistrationRepository) {
        this.clientRegistrationRepository = clientRegistrationRepository;
        this.delegate = new DefaultOAuth2AuthorizationRequestResolver(
                clientRegistrationRepository, OAuth2LoginContext.AUTHORIZATION_BASE_URI);
    }

    @Override
    public OAuth2AuthorizationRequest resolve(HttpServletRequest request) {
        if (isUnknownProvider(request)) {
            return null;
        }

        return withAppParameters(request, delegate.resolve(request));
    }

    @Override
    public OAuth2AuthorizationRequest resolve(HttpServletRequest request, String clientRegistrationId) {
        return withAppParameters(request, delegate.resolve(request, clientRegistrationId));
    }

    // 모르는 제공자를 그대로 넘기면 기본 구현이 예외를 던져 500 이 나간다
    private boolean isUnknownProvider(HttpServletRequest request) {
        String registrationId = AUTHORIZATION_REQUEST.matcher(request).getVariables().get(REGISTRATION_ID);

        return registrationId != null && clientRegistrationRepository.findByRegistrationId(registrationId) == null;
    }

    private OAuth2AuthorizationRequest withAppParameters(HttpServletRequest request,
            OAuth2AuthorizationRequest authorizationRequest) {
        if (authorizationRequest == null) {
            return null;
        }

        return OAuth2AuthorizationRequest.from(authorizationRequest)
                .attributes(attributes -> {
                    putIfPresent(attributes, OAuth2LoginContext.FRONTEND_REDIRECT_URI,
                            request.getParameter(OAuth2LoginContext.FRONTEND_REDIRECT_URI));
                    putIfPresent(attributes, OAuth2LoginContext.APP_CODE_CHALLENGE,
                            request.getParameter(OAuth2LoginContext.CODE_CHALLENGE));
                    putIfPresent(attributes, OAuth2LoginContext.LINK_TICKET,
                            request.getParameter(OAuth2LoginContext.LINK_TICKET));
                })
                .build();
    }

    private void putIfPresent(Map<String, Object> attributes, String name, String value) {
        if (value != null && !value.isBlank()) {
            attributes.put(name, value);
        }
    }
}
