package com.moneyminder.domain.account.auth;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.ArgumentMatchers.isNull;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.moneyminder.domain.account.auth.adapter.in.oauth2.OAuth2Properties;
import com.moneyminder.domain.account.auth.adapter.in.oauth2.PrincipalDetails;
import com.moneyminder.domain.account.auth.adapter.in.oauth2.handler.Oauth2SuccessHandler;
import com.moneyminder.domain.account.auth.adapter.in.oauth2.request.OAuth2LoginContext;
import com.moneyminder.domain.account.auth.application.port.in.AuthUseCase;
import com.moneyminder.domain.account.auth.domain.AuthUser;
import com.moneyminder.domain.account.auth.domain.SocialLogin;
import com.moneyminder.domain.account.auth.domain.type.AccountLink;
import com.moneyminder.global.exception.BaseException;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.security.authentication.TestingAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.oauth2.core.endpoint.OAuth2AuthorizationRequest;
import org.springframework.security.oauth2.core.user.DefaultOAuth2User;
import org.springframework.security.oauth2.core.user.OAuth2User;

class Oauth2SuccessHandlerTest {

    private static final String EMAIL = "social@moneyminder.com";
    private static final String ROLE = "ROLE_USER";
    private static final String REDIRECT_URI = "http://localhost:3000/oauth/callback";

    private AuthUseCase authUseCase;
    private Oauth2SuccessHandler handler;

    @BeforeEach
    void setUp() {
        authUseCase = mock(AuthUseCase.class);

        OAuth2Properties properties = new OAuth2Properties();
        properties.setAuthorizedRedirectUris(List.of("http://localhost:3000"));

        handler = new Oauth2SuccessHandler(authUseCase, properties);

        when(authUseCase.issueLoginCode(any(), any())).thenReturn("one-time-code");
    }

    @DisplayName("가입 처리된 회원으로 로그인하면 그 회원 앞으로 일회용 코드를 내고, 복귀 주소에는 코드만 싣는다.")
    @Test
    void whenPrincipalIsRegisteredUser_thenCodeIssuedForItsId() throws Exception {
        PrincipalDetails principal = principal(new AuthUser(7L, EMAIL, "소셜", ROLE), AccountLink.NONE);
        MockHttpServletResponse response = new MockHttpServletResponse();

        handler.onAuthenticationSuccess(request(), response, authentication(principal));

        assertThat(issuedFor().id()).isEqualTo(7L);
        verify(authUseCase).issueLoginCode(any(), isNull());
        assertThat(response.getRedirectedUrl()).isEqualTo(REDIRECT_URI + "?code=one-time-code");
    }

    @DisplayName("시작할 때 건 확인값을 코드에 묶고, 계정을 이었으면 그 결과를 복귀 주소에 싣는다.")
    @Test
    void whenChallengeAndLinked_thenCodeBoundAndLinkReported() throws Exception {
        PrincipalDetails linked = principal(new AuthUser(7L, EMAIL, "소셜", ROLE), AccountLink.LINKED);
        PrincipalDetails existing = principal(new AuthUser(8L, EMAIL, "소셜", ROLE), AccountLink.EXISTING);
        MockHttpServletResponse first = new MockHttpServletResponse();
        MockHttpServletResponse second = new MockHttpServletResponse();

        handler.onAuthenticationSuccess(request("challenge-value"), first, authentication(linked));
        handler.onAuthenticationSuccess(request("challenge-value"), second, authentication(existing));

        verify(authUseCase, times(2)).issueLoginCode(any(), eq("challenge-value"));
        assertThat(first.getRedirectedUrl()).isEqualTo(REDIRECT_URI + "?code=one-time-code&link=linked");
        assertThat(second.getRedirectedUrl()).isEqualTo(REDIRECT_URI + "?code=one-time-code&link=existing");
    }

    @DisplayName("돌아갈 주소를 담은 인가 요청이 없으면 코드를 내지 않는다.")
    @Test
    void whenNoAuthorizationRequest_thenNoCode() {
        PrincipalDetails principal = principal(new AuthUser(7L, EMAIL, "소셜", ROLE), AccountLink.NONE);

        assertThatThrownBy(() -> handler.onAuthenticationSuccess(new MockHttpServletRequest(),
                new MockHttpServletResponse(), authentication(principal)))
                .isInstanceOf(BaseException.class);

        verify(authUseCase, never()).issueLoginCode(any(), any());
    }

    @DisplayName("식별자가 없는 회원으로는 코드를 내지 않는다.")
    @Test
    void whenPrincipalHasNoId_thenNoCode() {
        PrincipalDetails principal = principal(new AuthUser(null, EMAIL, "소셜", ROLE), AccountLink.NONE);
        MockHttpServletResponse response = new MockHttpServletResponse();

        assertThatThrownBy(() -> handler.onAuthenticationSuccess(request(), response, authentication(principal)))
                .isInstanceOf(BaseException.class);

        verify(authUseCase, never()).issueLoginCode(any(), any());
        assertThat(response.getRedirectedUrl()).isNull();
    }

    @DisplayName("제공자가 준 이메일만으로는 회원을 찾아 주지 않는다.")
    @Test
    void whenPrincipalIsPlainOAuth2User_thenNoCode() {
        MockHttpServletResponse response = new MockHttpServletResponse();

        assertThatThrownBy(() -> handler.onAuthenticationSuccess(request(), response, authentication(plainUser())))
                .isInstanceOf(BaseException.class);

        verify(authUseCase, never()).issueLoginCode(any(), any());
        assertThat(response.getRedirectedUrl()).isNull();
    }

    private PrincipalDetails principal(AuthUser user, AccountLink link) {
        return new PrincipalDetails(SocialLogin.of(user, link), Map.of());
    }

    private AuthUser issuedFor() {
        ArgumentCaptor<SocialLogin> captor = ArgumentCaptor.forClass(SocialLogin.class);
        verify(authUseCase).issueLoginCode(captor.capture(), any());

        return captor.getValue().user();
    }

    private MockHttpServletRequest request() {
        return request(null);
    }

    private MockHttpServletRequest request(String codeChallenge) {
        Map<String, Object> attributes = new HashMap<>();
        attributes.put(OAuth2LoginContext.FRONTEND_REDIRECT_URI, REDIRECT_URI);
        if (codeChallenge != null) {
            attributes.put(OAuth2LoginContext.APP_CODE_CHALLENGE, codeChallenge);
        }

        MockHttpServletRequest request = new MockHttpServletRequest();
        OAuth2LoginContext.stash(request, OAuth2AuthorizationRequest.authorizationCode()
                .authorizationUri("https://provider.example/authorize").clientId("client")
                .attributes(attributes)
                .build());

        return request;
    }

    private OAuth2User plainUser() {
        return new DefaultOAuth2User(
                List.of(new SimpleGrantedAuthority(ROLE)), Map.of("email", EMAIL, "name", "소셜"), "email");
    }

    private Authentication authentication(Object principal) {
        return new TestingAuthenticationToken(principal, null);
    }
}
