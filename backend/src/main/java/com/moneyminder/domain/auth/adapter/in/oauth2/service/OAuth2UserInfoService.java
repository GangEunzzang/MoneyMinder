package com.moneyminder.domain.auth.adapter.in.oauth2.service;

import com.moneyminder.domain.auth.domain.AuthUser;
import java.util.Map;
import org.springframework.security.core.Authentication;
import org.springframework.security.oauth2.client.authentication.OAuth2AuthenticationToken;
import org.springframework.stereotype.Service;

@Service
public class OAuth2UserInfoService {

    public AuthUser extractUser(Authentication authentication) {
        OAuth2AuthenticationToken authToken = (OAuth2AuthenticationToken) authentication;
        Map<String, Object> attributes = authToken.getPrincipal().getAttributes();

        return AuthUser.social((String) attributes.get("email"), (String) attributes.get("name"));
    }
}
