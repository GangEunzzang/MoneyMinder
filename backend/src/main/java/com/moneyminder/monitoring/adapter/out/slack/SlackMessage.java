package com.moneyminder.monitoring.adapter.out.slack;

import com.moneyminder.global.config.ClockConfig;
import com.moneyminder.monitoring.domain.Alert;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.Map;

/** 배포 · 백업 스크립트(config/deploy/lib.sh 의 slack_alert)와 같은 모양이다. */
final class SlackMessage {

    private static final DateTimeFormatter TIME =
            DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm:ss 'KST'").withZone(ClockConfig.SERVICE_ZONE);

    private SlackMessage() {
    }

    static Map<String, Object> of(Alert alert) {
        String target = escape(alert.target().value());

        return Map.of("attachments", List.of(Map.of(
                "color", color(alert.level()),
                "fallback", "[MoneyMinder] " + alert.title() + " - " + target,
                "blocks", List.of(
                        Map.of("type", "section", "text", text("*" + alert.title() + "*\n`" + target + "`")),
                        Map.of("type", "section", "fields", alert.fields().stream().map(SlackMessage::field).toList()),
                        Map.of("type", "context", "elements",
                                List.of(text("MoneyMinder API  |  " + TIME.format(alert.occurredAt()))))))));
    }

    private static String color(Alert.Level level) {
        return switch (level) {
            case ERROR -> "#D92D20";
            case WARNING -> "#F79009";
        };
    }

    private static Map<String, Object> field(Alert.Field field) {
        return text("*" + field.label() + "*\n" + escape(field.value()));
    }

    /** verbatim 이 아니면 Slack 이 클래스 이름이나 주소를 링크로 바꾼다. */
    private static Map<String, Object> text(String text) {
        return Map.of("type", "mrkdwn", "text", text, "verbatim", true);
    }

    /** Slack 은 이 세 글자를 링크 · 멘션 문법으로 읽는다. */
    private static String escape(String text) {
        return text.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;");
    }
}
