package com.moneyminder.domain.account.auth.adapter.in.oauth2.service;

import com.moneyminder.domain.account.auth.adapter.in.oauth2.PrincipalDetails;
import com.moneyminder.domain.account.auth.adapter.in.oauth2.info.OAuth2UserInfo;
import com.moneyminder.domain.account.auth.adapter.in.oauth2.request.OAuth2HttpClients;
import com.moneyminder.domain.account.auth.adapter.in.oauth2.request.OAuth2LoginContext;
import com.moneyminder.domain.account.auth.application.port.in.AuthUseCase;
import com.moneyminder.domain.account.auth.domain.SocialLogin;
import com.moneyminder.domain.account.auth.domain.type.OAuthProvider;
import com.moneyminder.global.exception.BaseException;
import java.util.Map;
import org.springframework.security.oauth2.client.userinfo.DefaultOAuth2UserService;
import org.springframework.security.oauth2.client.userinfo.OAuth2UserRequest;
import org.springframework.security.oauth2.client.userinfo.OAuth2UserService;
import org.springframework.security.oauth2.core.OAuth2AuthenticationException;
import org.springframework.security.oauth2.core.OAuth2Error;
import org.springframework.security.oauth2.core.user.OAuth2User;
import org.springframework.stereotype.Service;

@Service
public class PrincipalOAuth2UserService implements OAuth2UserService<OAuth2UserRequest, OAuth2User> {

    private final AuthUseCase authUseCase;
    private final DefaultOAuth2UserService profileClient = new DefaultOAuth2UserService();

    public PrincipalOAuth2UserService(AuthUseCase authUseCase) {
        this.authUseCase = authUseCase;
        this.profileClient.setRestOperations(OAuth2HttpClients.userInfo());
    }

    @Override
    public OAuth2User loadUser(OAuth2UserRequest userRequest) throws OAuth2AuthenticationException {
        OAuth2User oAuth2User = profileClient.loadUser(userRequest);

        try {
            OAuthProvider provider = OAuthProvider.fromRegistrationId(
                    userRequest.getClientRegistration().getRegistrationId());
            Map<String, Object> attributes = attributesOf(provider, oAuth2User);
            SocialLogin login = authUseCase.startSocialLogin(
                    OAuth2UserInfo.of(provider, attributes).toProfile(), OAuth2LoginContext.currentLinkTicket());

            return new PrincipalDetails(login, attributes);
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
