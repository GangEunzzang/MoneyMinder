package com.moneyminder.domain.account.auth.adapter.in.web.filter;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.moneyminder.domain.account.auth.domain.CodeChallenge;
import com.moneyminder.domain.account.auth.properties.OAuth2Properties;
import com.moneyminder.global.exception.ResultCode;
import com.moneyminder.global.response.ErrorResponse;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.servlet.http.HttpSession;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import lombok.RequiredArgsConstructor;
import org.springframework.http.MediaType;
import org.springframework.web.filter.OncePerRequestFilter;

@RequiredArgsConstructor
public class CustomOAuth2RedirectFilter extends OncePerRequestFilter {

    public static final String FRONTEND_REDIRECT_URI = "frontend_redirect_uri";
    public static final String CODE_CHALLENGE = "code_challenge";
    public static final String LINK_TICKET = "link_ticket";

    private final OAuth2Properties oAuth2Properties;
    private final ObjectMapper objectMapper;

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain filterChain)
            throws ServletException, IOException {
        String frontendRedirectUri = request.getParameter(FRONTEND_REDIRECT_URI);

        // 제공자 화면으로 보내기 전에 끊는다. 로그인을 마친 뒤에 거절하면 사용자는 빈 화면에 남는다.
        if (!oAuth2Properties.isAuthorized(frontendRedirectUri)) {
            reject(response, ResultCode.OAUTH2_REDIRECT_NOT_ALLOWED);
            return;
        }

        String codeChallenge = request.getParameter(CODE_CHALLENGE);
        String linkTicket = request.getParameter(LINK_TICKET);
        boolean challengeNeeded = oAuth2Properties.isAppScheme(frontendRedirectUri) || linkTicket != null;

        if (codeChallenge == null ? challengeNeeded : !CodeChallenge.isWellFormed(codeChallenge)) {
            reject(response, ResultCode.OAUTH2_CODE_CHALLENGE_REQUIRED);
            return;
        }

        HttpSession session = request.getSession();
        session.setAttribute(FRONTEND_REDIRECT_URI, frontendRedirectUri);
        replace(session, CODE_CHALLENGE, codeChallenge);
        replace(session, LINK_TICKET, linkTicket);
        filterChain.doFilter(request, response);
    }

    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) throws ServletException {
        return !request.getRequestURI()
                .startsWith("/oauth2/authorization/");
    }

    // 같은 브라우저에서 앞서 시작한 로그인의 값이 이번 로그인에 섞이지 않게 한다
    private void replace(HttpSession session, String name, String value) {
        if (value == null) {
            session.removeAttribute(name);
            return;
        }

        session.setAttribute(name, value);
    }

    private void reject(HttpServletResponse response, ResultCode resultCode) throws IOException {
        response.setStatus(resultCode.getHttpStatus().value());
        response.setContentType(MediaType.APPLICATION_JSON_VALUE);
        response.setCharacterEncoding(StandardCharsets.UTF_8.name());
        objectMapper.writeValue(response.getWriter(), ErrorResponse.of(resultCode));
    }
}
