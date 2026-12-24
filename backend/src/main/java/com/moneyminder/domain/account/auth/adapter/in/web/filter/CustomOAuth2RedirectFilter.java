package com.moneyminder.domain.account.auth.adapter.in.web.filter;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.moneyminder.domain.account.auth.adapter.in.oauth2.OAuth2Properties;
import com.moneyminder.domain.account.auth.adapter.in.oauth2.request.OAuth2LoginContext;
import com.moneyminder.global.exception.ResultCode;
import com.moneyminder.global.response.ErrorResponse;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.util.regex.Pattern;
import lombok.RequiredArgsConstructor;
import org.apache.commons.lang3.StringUtils;
import org.springframework.http.MediaType;
import org.springframework.web.filter.OncePerRequestFilter;

@RequiredArgsConstructor
public class CustomOAuth2RedirectFilter extends OncePerRequestFilter {

    private static final String S256 = "S256";
    private static final Pattern S256_CHALLENGE = Pattern.compile("[A-Za-z0-9_-]{43}");

    private final OAuth2Properties oAuth2Properties;
    private final ObjectMapper objectMapper;

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain filterChain)
            throws ServletException, IOException {
        String frontendRedirectUri = request.getParameter(OAuth2LoginContext.FRONTEND_REDIRECT_URI);

        // 제공자 화면으로 보내기 전에 끊는다. 로그인을 마친 뒤에 거절하면 사용자는 빈 화면에 남는다.
        if (!oAuth2Properties.isAuthorized(frontendRedirectUri)) {
            reject(response, ResultCode.OAUTH2_REDIRECT_NOT_ALLOWED);
            return;
        }

        if (!pkceSatisfied(request, frontendRedirectUri)) {
            reject(response, ResultCode.OAUTH2_PKCE_REQUIRED);
            return;
        }

        filterChain.doFilter(request, response);
    }

    /**
     * 앱 스킴은 다른 앱이 가로챌 수 있어서, 코드를 받은 쪽이 시작한 쪽임을 S256 확인값으로 증명하게 한다.
     * 기기 계정을 이으려는 로그인은 어디로 돌아가든 증명해야 한다.
     */
    private boolean pkceSatisfied(HttpServletRequest request, String frontendRedirectUri) {
        String codeChallenge = request.getParameter(OAuth2LoginContext.CODE_CHALLENGE);

        if (codeChallenge == null) {
            return isWebScheme(frontendRedirectUri)
                    && StringUtils.isBlank(request.getParameter(OAuth2LoginContext.LINK_TICKET));
        }

        return S256.equals(request.getParameter(OAuth2LoginContext.CODE_CHALLENGE_METHOD))
                && S256_CHALLENGE.matcher(codeChallenge).matches();
    }

    private boolean isWebScheme(String uri) {
        String scheme = URI.create(uri).getScheme();

        return "http".equalsIgnoreCase(scheme) || "https".equalsIgnoreCase(scheme);
    }

    private void reject(HttpServletResponse response, ResultCode resultCode) throws IOException {
        response.setStatus(resultCode.getHttpStatus().value());
        response.setContentType(MediaType.APPLICATION_JSON_VALUE);
        response.setCharacterEncoding(StandardCharsets.UTF_8.name());
        objectMapper.writeValue(response.getWriter(), ErrorResponse.of(resultCode));
    }

    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) throws ServletException {
        return !request.getRequestURI()
                .startsWith(OAuth2LoginContext.AUTHORIZATION_BASE_URI + "/");
    }
}
