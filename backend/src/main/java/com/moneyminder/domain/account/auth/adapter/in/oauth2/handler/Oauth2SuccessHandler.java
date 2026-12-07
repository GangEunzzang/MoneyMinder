package com.moneyminder.domain.account.auth.adapter.in.oauth2.handler;


import com.moneyminder.domain.account.auth.adapter.in.oauth2.domain.PrincipalDetails;
import com.moneyminder.domain.account.auth.adapter.in.oauth2.service.OAuth2UserInfoService;
import com.moneyminder.domain.account.auth.adapter.in.web.filter.CustomOAuth2RedirectFilter;
import com.moneyminder.domain.account.auth.application.port.in.AuthUseCase;
import com.moneyminder.domain.account.auth.properties.OAuth2Properties;
import com.moneyminder.global.exception.BaseException;
import com.moneyminder.global.exception.ResultCode;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.Authentication;
import org.springframework.security.web.authentication.SimpleUrlAuthenticationSuccessHandler;
import org.springframework.stereotype.Component;
import org.springframework.web.util.UriComponentsBuilder;


@Component
@RequiredArgsConstructor
public class Oauth2SuccessHandler extends SimpleUrlAuthenticationSuccessHandler {

    private final AuthUseCase authUseCase;
    private final OAuth2Properties oAuth2Properties;
    private final OAuth2UserInfoService oAuth2UserInfoService;

    @Override
    public void onAuthenticationSuccess(HttpServletRequest request, HttpServletResponse response,
            Authentication authentication) throws IOException {
        String targetUrl = determineTargetUrl(request, response, authentication);

        if (response.isCommitted()) {
            logger.debug("Response has already been committed. Unable to redirect to " + targetUrl);
            return;
        }

        super.clearAuthenticationAttributes(request);
        super.getRedirectStrategy().sendRedirect(request, response, targetUrl);
    }

    @Override
    protected String determineTargetUrl(HttpServletRequest request, HttpServletResponse response,
            Authentication authentication) {
        String frontendRedirectUri = (String) request.getSession()
                .getAttribute(CustomOAuth2RedirectFilter.FRONTEND_REDIRECT_URI);

        if (!oAuth2Properties.isAuthorized(frontendRedirectUri)) {
            throw new BaseException(ResultCode.OAUTH2_REDIRECT_NOT_ALLOWED);
        }

        String codeChallenge = (String) request.getSession()
                .getAttribute(CustomOAuth2RedirectFilter.CODE_CHALLENGE);
        PrincipalDetails principal = oAuth2UserInfoService.principalOf(authentication);
        String code = principal.waitsForLink()
                ? authUseCase.issueLinkLoginCode(
                        principal.getPendingProfile(), principal.getLinkUserId(), codeChallenge)
                : authUseCase.issueLoginCode(principal.getUser(), codeChallenge);

        return UriComponentsBuilder
                .fromUriString(frontendRedirectUri)
                .queryParam("code", code)
                .build().toUriString();
    }
}
