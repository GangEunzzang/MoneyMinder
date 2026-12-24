package com.moneyminder.monitoring;

import static org.assertj.core.api.Assertions.assertThat;
import static org.awaitility.Awaitility.await;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.moneyminder.monitoring.adapter.out.slack.SlackAlertSender;
import com.moneyminder.monitoring.domain.Alert;
import com.sun.net.httpserver.HttpServer;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.concurrent.CopyOnWriteArrayList;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;

@ExtendWith(OutputCaptureExtension.class)
class SlackAlertSenderTest {

    private static final Alert ALERT = new Alert(Alert.Level.ERROR, "서버 오류",
            new Alert.Field("요청", "POST /api/v1/accounts"), List.of(new Alert.Field("오류", "<!channel> & 1a2b3c4d")), Instant.parse("2026-12-24T03:00:00Z"));

    private final List<JsonNode> received = new CopyOnWriteArrayList<>();
    private volatile String contentLength;
    private int status = 200;
    private HttpServer slack;

    @BeforeEach
    void startSlack() throws Exception {
        slack = HttpServer.create(new InetSocketAddress(InetAddress.getLoopbackAddress(), 0), 0);
        slack.createContext("/", exchange -> {
            contentLength = exchange.getRequestHeaders().getFirst("Content-Length");
            received.add(new ObjectMapper().readTree(exchange.getRequestBody()));
            exchange.sendResponseHeaders(status, -1);
            exchange.close();
        });
        slack.start();
    }

    @AfterEach
    void stopSlack() {
        slack.stop(0);
    }

    @DisplayName("한국 시각과 함께 보내고, 멘션으로 읽힐 글자는 막는다.")
    @Test
    void whenSent_thenEscapedText() throws Exception {
        SlackAlertSender sender = new SlackAlertSender(webhook());
        sender.send(ALERT);
        sender.destroy();

        JsonNode attachment = received.get(0).at("/attachments/0");
        assertThat(attachment.get("fallback").asText()).isEqualTo("[MoneyMinder] 서버 오류 - POST /api/v1/accounts");
        assertThat(attachment.at("/blocks/0/text/text").asText()).isEqualTo("*서버 오류*\n`POST /api/v1/accounts`");
        assertThat(attachment.at("/blocks/1/fields/0/text").asText())
                .isEqualTo("*오류*\n&lt;!channel&gt; &amp; 1a2b3c4d");
        assertThat(attachment.at("/blocks/2/elements/0/text").asText())
                .isEqualTo("MoneyMinder API  |  2026-12-24 12:00:00 KST");
        assertThat(contentLength).isNotNull();
    }

    @DisplayName("Slack 이 거절해도 다음 알림을 보내고, 로그에 웹훅 주소를 남기지 않는다.")
    @Test
    void whenRejected_thenKeepsSendingWithoutLeakingWebhook(CapturedOutput output) throws Exception {
        status = 500;
        SlackAlertSender sender = new SlackAlertSender(webhook());
        sender.send(ALERT);
        sender.send(ALERT);

        await().atMost(Duration.ofSeconds(5)).until(() -> received.size() == 2);
        sender.destroy();
        assertThat(output.getAll()).contains("Slack 알림을 보내지 못했다").doesNotContain("secret-hook");
    }

    @DisplayName("웹훅 주소가 없으면 보내지 않는다.")
    @Test
    void whenWebhookUnset_thenSendsNothing() throws Exception {
        SlackAlertSender sender = new SlackAlertSender("");
        sender.send(ALERT);
        sender.destroy();

        assertThat(received).isEmpty();
    }

    private String webhook() {
        return "http://127.0.0.1:" + slack.getAddress().getPort() + "/secret-hook";
    }
}
