package com.moneyminder.domain.account.auth.adapter.in.oauth2.service;

import com.moneyminder.domain.account.auth.adapter.in.oauth2.domain.PrincipalDetails;
import com.moneyminder.domain.account.auth.adapter.in.oauth2.info.OAuth2UserInfo;
import com.moneyminder.domain.account.auth.adapter.in.web.filter.CustomOAuth2RedirectFilter;
import com.moneyminder.domain.account.auth.application.port.in.AuthUseCase;
import com.moneyminder.domain.account.auth.domain.type.OAuthProvider;
import com.moneyminder.global.exception.BaseException;
import com.moneyminder.global.exception.ResultCode;
import jakarta.servlet.http.HttpSession;
import java.util.Map;
import java.util.Optional;
import lombok.RequiredArgsConstructor;
import org.apache.commons.lang3.StringUtils;
import org.springframework.security.oauth2.client.userinfo.DefaultOAuth2UserService;
import org.springframework.security.oauth2.client.userinfo.OAuth2UserRequest;
import org.springframework.security.oauth2.client.userinfo.OAuth2UserService;
import org.springframework.security.oauth2.core.OAuth2AuthenticationException;
import org.springframework.security.oauth2.core.OAuth2Error;
import org.springframework.security.oauth2.core.user.OAuth2User;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.context.request.RequestContextHolder;
import org.springframework.web.context.request.ServletRequestAttributes;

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

        try {
            OAuthProvider provider = OAuthProvider.fromRegistrationId(registrationId);
            Map<String, Object> attributes = attributesOf(provider, oAuth2User);
            OAuth2UserInfo oAuth2UserInfo = OAuth2UserInfo.of(provider, attributes);

            if (StringUtils.isBlank(oAuth2UserInfo.providerId())) {
                throw new BaseException(ResultCode.OAUTH2_PROFILE_INCOMPLETE);
            }

            // 기기 계정에 붙이는 일은 여기서 하지 않는다. 코드를 바꿔 가는 쪽이 로그인을 시작한 기기인지 확인한 뒤에 한다.
            Optional<Long> linkUserId = linkTicket().flatMap(authUseCase::consumeLinkTicket);
            if (linkUserId.isPresent()) {
                return PrincipalDetails.waitingForLink(oAuth2UserInfo.toProfile(), linkUserId.get(), attributes);
            }

            return new PrincipalDetails(authUseCase.registerSocial(oAuth2UserInfo.toProfile()), attributes);
        } catch (BaseException e) {
            // 필터 안이라 AuthenticationException 이어야 실패 핸들러가 응답 규격을 맞춘다
            throw new OAuth2AuthenticationException(new OAuth2Error(e.getResultCode().name()), e.getMessage(), e);
        }
    }

    private Optional<String> linkTicket() {
        if (!(RequestContextHolder.getRequestAttributes() instanceof ServletRequestAttributes attributes)) {
            return Optional.empty();
        }

        HttpSession session = attributes.getRequest().getSession(false);

        return session == null
                ? Optional.empty()
                : Optional.ofNullable((String) session.getAttribute(CustomOAuth2RedirectFilter.LINK_TICKET));
    }

    @SuppressWarnings("unchecked")
    private Map<String, Object> attributesOf(OAuthProvider provider, OAuth2User oAuth2User) {
        if (provider == OAuthProvider.NAVER) {
            return (Map<String, Object>) oAuth2User.getAttributes().get("response");
        }

        return oAuth2User.getAttributes();
    }
}
