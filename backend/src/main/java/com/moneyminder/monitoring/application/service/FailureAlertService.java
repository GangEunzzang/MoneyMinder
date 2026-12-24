package com.moneyminder.monitoring.application.service;

import com.moneyminder.global.failure.RequestCrashed;
import com.moneyminder.global.failure.RequestRejected;
import com.moneyminder.global.failure.TaskCrashed;
import com.moneyminder.monitoring.application.port.in.FailureAlertUseCase;
import com.moneyminder.monitoring.application.port.out.AlertSender;
import com.moneyminder.monitoring.domain.Alert;
import com.moneyminder.monitoring.domain.CrashGroups;
import com.moneyminder.monitoring.domain.RepeatedRejections;
import java.time.Clock;
import java.time.Instant;
import java.util.List;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;

@Slf4j
@Service
@RequiredArgsConstructor
public class FailureAlertService implements FailureAlertUseCase {

    private final List<AlertSender> senders;
    private final Clock clock;
    private final CrashGroups crashes = new CrashGroups();
    private final RepeatedRejections rejections = new RepeatedRejections();

    @Override
    public void report(RequestCrashed crash) {
        Instant now = clock.instant();

        crashes.record(crash, now).ifPresent(missed -> send(Alert.of(crash, missed, now)));
    }

    @Override
    public void report(RequestRejected rejection) {
        Instant now = clock.instant();
        if (!rejections.record(rejection, now)) {
            return;
        }

        log.warn("같은 요청이 계속 실패한다: {}", rejection);
        send(Alert.of(rejection, now));
    }

    @Override
    public void report(TaskCrashed crash) {
        Instant now = clock.instant();

        crashes.record(crash, now).ifPresent(missed -> send(Alert.of(crash, missed, now)));
    }

    private void send(Alert alert) {
        senders.forEach(sender -> sender.send(alert));
    }
}
