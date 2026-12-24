package com.moneyminder.global.failure;

import com.moneyminder.global.exception.BaseException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.security.authentication.AnonymousAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.web.method.HandlerMethod;
import org.springframework.web.servlet.DispatcherServlet;
import org.springframework.web.servlet.HandlerInterceptor;

@Component
@RequiredArgsConstructor
public class RequestFailureInterceptor implements HandlerInterceptor {

    private final ApplicationEventPublisher events;

    @Override
    public void afterCompletion(HttpServletRequest request, HttpServletResponse response, Object handler,
            Exception ex) {
        int status = response.getStatus();
        if (status < 400 || status >= 500 || !(handler instanceof HandlerMethod)) {
            return;
        }

        events.publishEvent(new RequestRejected(
                user(), request.getMethod(), RoutePattern.of(request), status, reason(request)));
    }

    private String user() {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        if (authentication == null || authentication instanceof AnonymousAuthenticationToken) {
            return "로그인 전";
        }

        return "사용자 " + authentication.getName();
    }

    private String reason(HttpServletRequest request) {
        Object exception = request.getAttribute(DispatcherServlet.EXCEPTION_ATTRIBUTE);
        if (exception instanceof BaseException baseException) {
            return baseException.getResultCode().name();
        }

        return exception == null ? "" : exception.getClass().getSimpleName();
    }
}
