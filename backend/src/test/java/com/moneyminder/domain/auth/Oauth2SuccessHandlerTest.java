package com.moneyminder.domain.auth;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.moneyminder.domain.auth.adapter.in.oauth2.domain.PrincipalDetails;
import com.moneyminder.domain.auth.adapter.in.oauth2.handler.Oauth2SuccessHandler;
import com.moneyminder.domain.auth.adapter.in.oauth2.service.OAuth2UserInfoService;
import com.moneyminder.domain.auth.adapter.in.web.filter.CustomOAuth2RedirectFilter;
import com.moneyminder.domain.auth.application.port.in.TokenUseCase;
import com.moneyminder.domain.auth.application.port.out.UserDirectory;
import com.moneyminder.domain.auth.domain.AuthUser;
import com.moneyminder.domain.auth.domain.TokenInfo;
import com.moneyminder.domain.auth.properties.OAuth2Properties;
import com.moneyminder.global.exception.BaseException;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.security.authentication.TestingAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.oauth2.core.user.DefaultOAuth2User;
import org.springframework.security.oauth2.core.user.OAuth2User;

class Oauth2SuccessHandlerTest {

    private static final String EMAIL = "social@moneyminder.com";
    private static final String ROLE = "ROLE_USER";
    private static final String REDIRECT_URI = "http://localhost:3000/oauth/callback";

    private TokenUseCase tokenUseCase;
    private UserDirectory userDirectory;
    private Oauth2SuccessHandler handler;

    @BeforeEach
    void setUp() {
        tokenUseCase = mock(TokenUseCase.class);
        userDirectory = mock(UserDirectory.class);

        OAuth2Properties properties = new OAuth2Properties();
        properties.setAuthorizedRedirectUris(List.of("http://localhost:3000"));

        handler = new Oauth2SuccessHandler(tokenUseCase, properties, new OAuth2UserInfoService(userDirectory));

        when(tokenUseCase.generateToken(any())).thenReturn(TokenInfo.create("access", "refresh"));
    }

    @DisplayName("가입 처리된 회원으로 로그인하면 그 회원의 식별자로 토큰을 발급한다.")
    @Test
    void whenPrincipalIsRegisteredUser_thenTokenIssuedForItsId() throws Exception {
        PrincipalDetails principal = new PrincipalDetails(new AuthUser(7L, EMAIL, "소셜", ROLE), Map.of());
        MockHttpServletResponse response = new MockHttpServletResponse();

        handler.onAuthenticationSuccess(request(), response, authentication(principal));

        assertThat(issuedFor().id()).isEqualTo(7L);
        assertThat(response.getRedirectedUrl()).startsWith(REDIRECT_URI).contains("accessToken=access");
    }

    @DisplayName("주체가 회원 정보를 들고 있지 않으면 이메일로 가입된 회원을 찾아 그 식별자로 발급한다.")
    @Test
    void whenPrincipalIsPlainOAuth2User_thenResolvedThroughUserDirectory() throws Exception {
        when(userDirectory.findByEmail(EMAIL)).thenReturn(Optional.of(new AuthUser(5L, EMAIL, "소셜", ROLE)));

        handler.onAuthenticationSuccess(request(), new MockHttpServletResponse(), authentication(plainUser()));

        assertThat(issuedFor().id()).isEqualTo(5L);
    }

    @DisplayName("식별자가 없는 회원으로는 토큰을 발급하지 않는다.")
    @Test
    void whenPrincipalHasNoId_thenNoToken() {
        PrincipalDetails principal = new PrincipalDetails(new AuthUser(null, EMAIL, "소셜", ROLE), Map.of());
        MockHttpServletResponse response = new MockHttpServletResponse();

        assertThatThrownBy(() -> handler.onAuthenticationSuccess(request(), response, authentication(principal)))
                .isInstanceOf(BaseException.class);

        verify(tokenUseCase, never()).generateToken(any());
        assertThat(response.getRedirectedUrl()).isNull();
    }

    @DisplayName("가입되지 않은 이메일이면 토큰을 발급하지 않는다.")
    @Test
    void whenEmailNotRegistered_thenNoToken() {
        when(userDirectory.findByEmail(EMAIL)).thenReturn(Optional.empty());
        MockHttpServletResponse response = new MockHttpServletResponse();

        assertThatThrownBy(() -> handler.onAuthenticationSuccess(request(), response, authentication(plainUser())))
                .isInstanceOf(BaseException.class);

        verify(tokenUseCase, never()).generateToken(any());
        assertThat(response.getRedirectedUrl()).isNull();
    }

    private AuthUser issuedFor() {
        ArgumentCaptor<AuthUser> captor = ArgumentCaptor.forClass(AuthUser.class);
        verify(tokenUseCase).generateToken(captor.capture());

        return captor.getValue();
    }

    private MockHttpServletRequest request() {
        MockHttpServletRequest request = new MockHttpServletRequest();
        request.getSession().setAttribute(CustomOAuth2RedirectFilter.FRONTEND_REDIRECT_URI, REDIRECT_URI);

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
