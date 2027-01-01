package com.moneyminder.monitoring.adapter.out.slack;

import com.moneyminder.global.http.TimeoutRequestFactory;
import com.moneyminder.monitoring.application.port.out.AlertSender;
import com.moneyminder.monitoring.domain.Alert;
import java.util.Map;
import java.util.concurrent.ArrayBlockingQueue;
import java.util.concurrent.ThreadPoolExecutor;
import java.util.concurrent.TimeUnit;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.DisposableBean;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.http.client.BufferingClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;

/** 스레드 하나로 차례로 보낸다. 대기열이 차면 버리고 로그만 남긴다. 알림이 요청을 막지 않는다. */
@Slf4j
@Component
public class SlackAlertSender implements AlertSender, DisposableBean {

    private static final int QUEUE_CAPACITY = 100;

    private final String webhookUrl;
    private final RestClient restClient = RestClient.builder()
            // 모아서 보내야 Content-Length 가 붙는다. 없으면 조각으로 나가 받지 못하는 서버가 있다
            .requestFactory(new BufferingClientHttpRequestFactory(TimeoutRequestFactory.create()))
            .build();
    private final ThreadPoolExecutor executor = new ThreadPoolExecutor(1, 1, 0, TimeUnit.SECONDS,
            new ArrayBlockingQueue<>(QUEUE_CAPACITY),
            task -> new Thread(task, "slack-alert"),
            (task, pool) -> log.warn("Slack 대기열이 차서 알림을 버린다"));

    public SlackAlertSender(@Value("${slack.webhook-url:}") String webhookUrl) {
        this.webhookUrl = webhookUrl;
    }

    @Override
    public void send(Alert alert) {
        if (webhookUrl.isBlank()) {
            return;
        }

        Map<String, Object> message = SlackMessage.of(alert);
        executor.execute(() -> post(message));
    }

    @Override
    public void destroy() throws InterruptedException {
        executor.shutdown();
        if (!executor.awaitTermination(3, TimeUnit.SECONDS)) {
            executor.shutdownNow();
        }
    }

    private void post(Map<String, Object> message) {
        try {
            restClient.post()
                    .uri(webhookUrl)
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(message)
                    .retrieve()
                    .toBodilessEntity();
        } catch (RestClientException | IllegalArgumentException e) {
            // 예외 메시지에 웹훅 주소가 그대로 들어 있어 종류만 남긴다
            log.warn("Slack 알림을 보내지 못했다: {}", e.getClass().getSimpleName());
        }
    }
}
