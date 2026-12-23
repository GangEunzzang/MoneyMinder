package com.moneyminder.global.monitoring;

import com.moneyminder.global.application.SlackService;
import com.moneyminder.global.exception.BaseException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.security.authentication.AnonymousAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.web.method.HandlerMethod;
import org.springframework.web.servlet.DispatcherServlet;
import org.springframework.web.servlet.HandlerInterceptor;
import org.springframework.web.servlet.HandlerMapping;

@Slf4j
@Component
@RequiredArgsConstructor
public class RepeatedFailureInterceptor implements HandlerInterceptor {

    /** 오래 쉰 사람의 토큰이 만료되는 것은 정상이라 세지 않는다. */
    private static final String REISSUE_PATH = "/api/v1/auth/reissue";

    private final RepeatedFailureDetector detector;
    private final SlackService slackService;

    @Override
    public void afterCompletion(HttpServletRequest request, HttpServletResponse response, Object handler,
            Exception ex) {
        int status = response.getStatus();
        if (status < 400 || status >= 500 || status == HttpServletResponse.SC_UNAUTHORIZED
                || !(handler instanceof HandlerMethod)) {
            return;
        }

        String path = String.valueOf(request.getAttribute(HandlerMapping.BEST_MATCHING_PATTERN_ATTRIBUTE));
        if (path.equals(REISSUE_PATH)) {
            return;
        }

        RepeatedFailure failure = new RepeatedFailure(user(), request.getMethod(), path, reason(request, status));
        if (!detector.record(failure)) {
            return;
        }

        log.warn("같은 요청이 계속 실패한다: {} {} {} {}",
                failure.method(), failure.path(), failure.reason(), failure.user());
        slackService.send(failure);
    }

    private String user() {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        if (authentication == null || authentication instanceof AnonymousAuthenticationToken) {
            return "로그인 전";
        }

        return "사용자 " + authentication.getName();
    }

    private String reason(HttpServletRequest request, int status) {
        Object exception = request.getAttribute(DispatcherServlet.EXCEPTION_ATTRIBUTE);
        if (exception instanceof BaseException baseException) {
            return status + " " + baseException.getResultCode().name();
        }

        return exception == null ? String.valueOf(status) : status + " " + exception.getClass().getSimpleName();
    }
}
