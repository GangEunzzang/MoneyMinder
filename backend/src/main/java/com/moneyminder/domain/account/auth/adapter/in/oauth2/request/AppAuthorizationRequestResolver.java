package com.moneyminder.domain.account.auth.adapter.in.oauth2.request;

import jakarta.servlet.http.HttpServletRequest;
import java.util.Map;
import org.springframework.security.oauth2.client.registration.ClientRegistrationRepository;
import org.springframework.security.oauth2.client.web.DefaultOAuth2AuthorizationRequestResolver;
import org.springframework.security.oauth2.client.web.OAuth2AuthorizationRequestResolver;
import org.springframework.security.oauth2.core.endpoint.OAuth2AuthorizationRequest;
import org.springframework.stereotype.Component;

@Component
public class AppAuthorizationRequestResolver implements OAuth2AuthorizationRequestResolver {

    private final OAuth2AuthorizationRequestResolver delegate;

    public AppAuthorizationRequestResolver(ClientRegistrationRepository clientRegistrationRepository) {
        this.delegate = new DefaultOAuth2AuthorizationRequestResolver(
                clientRegistrationRepository, OAuth2LoginContext.AUTHORIZATION_BASE_URI);
    }

    @Override
    public OAuth2AuthorizationRequest resolve(HttpServletRequest request) {
        return withAppParameters(request, delegate.resolve(request));
    }

    @Override
    public OAuth2AuthorizationRequest resolve(HttpServletRequest request, String clientRegistrationId) {
        return withAppParameters(request, delegate.resolve(request, clientRegistrationId));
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
