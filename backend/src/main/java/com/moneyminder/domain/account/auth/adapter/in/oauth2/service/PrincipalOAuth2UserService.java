package com.moneyminder.domain.account.auth.adapter.in.oauth2.service;

import com.moneyminder.domain.account.auth.adapter.in.oauth2.domain.PrincipalDetails;
import com.moneyminder.domain.account.auth.adapter.in.oauth2.info.OAuth2UserInfo;
import com.moneyminder.domain.account.auth.adapter.in.oauth2.request.OAuth2LoginContext;
import com.moneyminder.domain.account.auth.application.port.in.AuthUseCase;
import com.moneyminder.domain.account.auth.domain.SocialLogin;
import com.moneyminder.domain.account.auth.domain.type.OAuthProvider;
import com.moneyminder.global.exception.BaseException;
import java.util.Map;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.security.oauth2.client.userinfo.DefaultOAuth2UserService;
import org.springframework.security.oauth2.client.userinfo.OAuth2UserRequest;
import org.springframework.security.oauth2.client.userinfo.OAuth2UserService;
import org.springframework.security.oauth2.core.OAuth2AuthenticationException;
import org.springframework.security.oauth2.core.OAuth2Error;
import org.springframework.security.oauth2.core.user.OAuth2User;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Slf4j
@RequiredArgsConstructor
@Service
public class PrincipalOAuth2UserService implements OAuth2UserService<OAuth2UserRequest, OAuth2User> {

    private final AuthUseCase authUseCase;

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

        try {
            OAuthProvider provider = OAuthProvider.fromRegistrationId(registrationId);
            Map<String, Object> attributes = attributesOf(provider, oAuth2User);
            OAuth2UserInfo oAuth2UserInfo = OAuth2UserInfo.of(provider, attributes);

            SocialLogin login = authUseCase.loginSocial(
                    oAuth2UserInfo.email(), oAuth2UserInfo.name(), oAuth2UserInfo.provider(),
                    oAuth2UserInfo.providerId(), OAuth2LoginContext.currentLinkTicket());

            return new PrincipalDetails(login.user(), attributes, login.link());
        } catch (BaseException e) {
            // 필터 안이라 AuthenticationException 이어야 실패 핸들러가 응답 규격을 맞춘다
            throw new OAuth2AuthenticationException(new OAuth2Error(e.getResultCode().name()), e.getMessage(), e);
        }
    }

    @SuppressWarnings("unchecked")
    private Map<String, Object> attributesOf(OAuthProvider provider, OAuth2User oAuth2User) {
        if (provider == OAuthProvider.NAVER) {
            return (Map<String, Object>) oAuth2User.getAttributes().get("response");
        }

        return oAuth2User.getAttributes();
    }
}
