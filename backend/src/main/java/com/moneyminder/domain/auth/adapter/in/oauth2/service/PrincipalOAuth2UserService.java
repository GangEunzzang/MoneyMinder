package com.moneyminder.domain.auth.adapter.in.oauth2.service;

import com.moneyminder.domain.auth.adapter.in.oauth2.domain.PrincipalDetails;
import com.moneyminder.domain.auth.adapter.in.oauth2.info.OAuth2UserInfo;
import com.moneyminder.domain.auth.application.port.out.UserDirectory;
import com.moneyminder.domain.auth.domain.AuthUser;
import com.moneyminder.domain.auth.domain.type.OAuthProvider;
import java.util.HashMap;
import java.util.Map;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.security.oauth2.client.userinfo.DefaultOAuth2UserService;
import org.springframework.security.oauth2.client.userinfo.OAuth2UserRequest;
import org.springframework.security.oauth2.client.userinfo.OAuth2UserService;
import org.springframework.security.oauth2.core.OAuth2AuthenticationException;
import org.springframework.security.oauth2.core.user.OAuth2User;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Slf4j
@RequiredArgsConstructor
@Service
public class PrincipalOAuth2UserService implements OAuth2UserService<OAuth2UserRequest, OAuth2User> {

    private final UserDirectory userDirectory;

    @Transactional
    @Override
    public OAuth2User loadUser(OAuth2UserRequest userRequest) throws OAuth2AuthenticationException {
        OAuth2UserService<OAuth2UserRequest, OAuth2User> oAuth2UserService = new DefaultOAuth2UserService();
        OAuth2User oAuth2User = oAuth2UserService.loadUser(userRequest);

        String registrationId = userRequest.getClientRegistration().getRegistrationId();
        String userNameAttributeName = userRequest.getClientRegistration().getProviderDetails()
                .getUserInfoEndpoint().getUserNameAttributeName();

        log.info("registrationId : {}", registrationId);
        log.info("userNameAttributeName : {}", userNameAttributeName);
        log.info("OAuth2User attributes: {}", oAuth2User.getAttributes());

        OAuthProvider provider = OAuthProvider.fromRegistrationId(registrationId);
        Map<String, Object> attributes = new HashMap<>();

        switch (provider) {
            case GOOGLE -> attributes = oAuth2User.getAttributes();
            case NAVER -> attributes = (Map<String, Object>) oAuth2User.getAttributes().get("response");
        }

        OAuth2UserInfo oAuth2UserInfo = OAuth2UserInfo.of(provider, attributes);

        AuthUser user = userDirectory.registerSocial(
                oAuth2UserInfo.email(), oAuth2UserInfo.name(), oAuth2UserInfo.provider());

        return new PrincipalDetails(user, attributes);
    }
}
