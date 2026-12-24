package com.moneyminder.monitoring;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.timeout;
import static org.mockito.Mockito.verify;

import com.moneyminder.global.failure.TaskFailureConfig;
import com.moneyminder.monitoring.adapter.in.event.FailureListener;
import com.moneyminder.monitoring.application.port.out.AlertSender;
import com.moneyminder.monitoring.application.service.FailureAlertService;
import com.moneyminder.monitoring.domain.Alert;
import java.time.Clock;
import java.time.Instant;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.boot.autoconfigure.AutoConfigurations;
import org.springframework.boot.autoconfigure.task.TaskExecutionAutoConfiguration;
import org.springframework.boot.autoconfigure.task.TaskSchedulingAutoConfiguration;
import org.springframework.boot.test.context.runner.ApplicationContextRunner;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.TaskScheduler;
import org.springframework.scheduling.annotation.Async;
import org.springframework.scheduling.annotation.EnableAsync;
import org.springframework.scheduling.annotation.EnableScheduling;

class TaskFailureAlertTest {

    private final AlertSender sender = mock(AlertSender.class);
    private final ApplicationContextRunner runner = new ApplicationContextRunner()
            .withConfiguration(AutoConfigurations.of(
                    TaskExecutionAutoConfiguration.class, TaskSchedulingAutoConfiguration.class))
            .withBean(AlertSender.class, () -> sender)
            .withBean(Clock.class, Clock::systemUTC)
            .withUserConfiguration(TaskFailureConfig.class, FailureAlertService.class, FailureListener.class,
                    Tasks.class);

    @DisplayName("비동기 작업이 실패하면 작업 이름과 위치만 알리고, 스프링 기본 풀에서 돈다.")
    @Test
    void whenAsyncFails_thenAlertsWithoutValues() {
        runner.run(context -> {
            context.getBean(Mailer.class).send("비밀@example.com");

            Alert alert = sentAlert();
            assertThat(alert.details().get(0)).isEqualTo("Mailer.send");
            assertThat(alert.details().get(1)).startsWith("IllegalStateException · TaskFailureAlertTest.java:");
            assertThat(alert.details().get(2)).matches("추적 번호 [0-9a-f]{8}");
            assertThat(alert.toString()).doesNotContain("비밀");
            assertThat(context.getBean(Mailer.class).thread()).startsWith("task-");
        });
    }

    @DisplayName("예약 작업이 실패해도 알린다.")
    @Test
    void whenScheduledFails_thenAlerts() {
        runner.run(context -> {
            context.getBean(TaskScheduler.class).schedule(() -> {
                throw new IllegalStateException("비밀");
            }, Instant.now());

            assertThat(sentAlert().details().get(0)).isEqualTo("예약 작업");
        });
    }

    private Alert sentAlert() {
        ArgumentCaptor<Alert> alert = ArgumentCaptor.forClass(Alert.class);
        verify(sender, timeout(5_000)).send(any());
        verify(sender).send(alert.capture());

        return alert.getValue();
    }

    @Configuration
    @EnableAsync
    @EnableScheduling
    static class Tasks {

        @Bean
        Mailer mailer() {
            return new Mailer();
        }
    }

    static class Mailer {

        private volatile String thread;

        @Async
        public void send(String email) {
            thread = Thread.currentThread().getName();
            throw new IllegalStateException(email);
        }

        public String thread() {
            return thread;
        }
    }
}
