package com.moneyminder.monitoring.adapter.out.slack;

import com.moneyminder.global.config.ClockConfig;
import com.moneyminder.monitoring.domain.Alert;
import java.time.format.DateTimeFormatter;

final class SlackText {

    private static final DateTimeFormatter TIME =
            DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm:ss").withZone(ClockConfig.SERVICE_ZONE);

    private SlackText() {
    }

    static String of(Alert alert) {
        String icon = switch (alert.level()) {
            case ERROR -> "🚨";
            case WARNING -> "⚠️";
        };

        return escape(icon + " *" + alert.title() + "*\n" + String.join("\n", alert.details())
                + "\n" + TIME.format(alert.occurredAt()));
    }

    /** Slack 은 이 세 글자를 링크 · 멘션 문법으로 읽는다. */
    private static String escape(String text) {
        return text.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;");
    }
}
