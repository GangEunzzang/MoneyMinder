package com.moneyminder.domain.account.auth.adapter.in.oauth2.handler;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.moneyminder.domain.account.auth.adapter.in.web.filter.CustomOAuth2RedirectFilter;
import com.moneyminder.domain.account.auth.properties.OAuth2Properties;
import com.moneyminder.global.exception.BaseException;
import com.moneyminder.global.exception.ResultCode;
import com.moneyminder.global.response.ErrorResponse;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.servlet.http.HttpSession;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import lombok.RequiredArgsConstructor;
import org.springframework.http.MediaType;
import org.springframework.security.core.AuthenticationException;
import org.springframework.security.web.authentication.AuthenticationFailureHandler;
import org.springframework.stereotype.Component;
import org.springframework.web.util.UriComponentsBuilder;

@RequiredArgsConstructor
@Component
public class OAuth2FailureHandler implements AuthenticationFailureHandler {

    private final ObjectMapper objectMapper;
    private final OAuth2Properties oAuth2Properties;

    @Override
    public void onAuthenticationFailure(HttpServletRequest request, HttpServletResponse response,
            AuthenticationException exception) throws IOException {
        ResultCode resultCode = resultCodeOf(exception);

        String frontendRedirectUri = frontendRedirectUriOf(request);
        if (oAuth2Properties.isAuthorized(frontendRedirectUri)) {
            response.sendRedirect(UriComponentsBuilder.fromUriString(frontendRedirectUri)
                    .queryParam("error", resultCode.name())
                    .build().toUriString());
            return;
        }


        response.setStatus(resultCode.getHttpStatus().value());
        response.setContentType(MediaType.APPLICATION_JSON_VALUE);
        response.setCharacterEncoding(StandardCharsets.UTF_8.name());

        objectMapper.writeValue(response.getWriter(), ErrorResponse.of(resultCode));
    }

    private String frontendRedirectUriOf(HttpServletRequest request) {
        HttpSession session = request.getSession(false);

        return session == null ? null : (String) session.getAttribute(CustomOAuth2RedirectFilter.FRONTEND_REDIRECT_URI);
    }

    private ResultCode resultCodeOf(AuthenticationException exception) {
        if (exception.getCause() instanceof BaseException cause) {
            return cause.getResultCode();
        }

        return ResultCode.OAUTH2_LOGIN_FAILED;
    }
}
