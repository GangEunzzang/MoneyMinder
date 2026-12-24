package com.moneyminder.global.failure;

import jakarta.servlet.http.HttpServletRequest;
import org.springframework.web.servlet.HandlerMapping;

public final class RoutePattern {

    private static final String UNKNOWN = "알 수 없는 주소";

    private RoutePattern() {
    }

    public static String of(HttpServletRequest request) {
        Object pattern = request.getAttribute(HandlerMapping.BEST_MATCHING_PATTERN_ATTRIBUTE);

        return pattern == null ? UNKNOWN : pattern.toString();
    }
}
