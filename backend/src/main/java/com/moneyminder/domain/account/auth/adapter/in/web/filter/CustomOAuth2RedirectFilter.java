package com.moneyminder.domain.account.auth.adapter.in.web.filter;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.moneyminder.domain.account.auth.properties.OAuth2Properties;
import com.moneyminder.global.exception.ResultCode;
import com.moneyminder.global.response.ErrorResponse;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import lombok.RequiredArgsConstructor;
import org.springframework.http.MediaType;
import org.springframework.web.filter.OncePerRequestFilter;

@RequiredArgsConstructor
public class CustomOAuth2RedirectFilter extends OncePerRequestFilter {

    public static final String FRONTEND_REDIRECT_URI = "frontend_redirect_uri";

    private final OAuth2Properties oAuth2Properties;
    private final ObjectMapper objectMapper;

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain filterChain)
            throws ServletException, IOException {
        String frontendRedirectUri = request.getParameter(FRONTEND_REDIRECT_URI);

        // 제공자 화면으로 보내기 전에 끊는다. 로그인을 마친 뒤에 거절하면 사용자는 빈 화면에 남는다.
        if (!oAuth2Properties.isAuthorized(frontendRedirectUri)) {
            ResultCode resultCode = ResultCode.OAUTH2_REDIRECT_NOT_ALLOWED;
            response.setStatus(resultCode.getHttpStatus().value());
            response.setContentType(MediaType.APPLICATION_JSON_VALUE);
            response.setCharacterEncoding(StandardCharsets.UTF_8.name());
            objectMapper.writeValue(response.getWriter(), ErrorResponse.of(resultCode));
            return;
        }

        request.getSession().setAttribute(FRONTEND_REDIRECT_URI, frontendRedirectUri);

        filterChain.doFilter(request, response);
    }

    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) throws ServletException {
        return !request.getRequestURI()
                .startsWith("/oauth2/authorization/");
    }
}
