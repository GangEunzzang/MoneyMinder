package com.moneyminder.monitoring.adapter.in.event;

import com.moneyminder.global.failure.RequestCrashed;
import com.moneyminder.global.failure.RequestRejected;
import com.moneyminder.global.failure.TaskCrashed;
import com.moneyminder.monitoring.application.port.in.FailureAlertUseCase;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Component;

/**
 * 발행 기록을 DB 에 남기는 리스너를 쓰지 않는다. DB 가 죽었을 때 그 알림까지 막힌다.
 * 요청 스레드에서 돌기 때문에 여기서 난 예외가 나가면 사용자가 받을 오류 응답이 바뀐다.
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class FailureListener {

    private final FailureAlertUseCase failureAlertUseCase;

    @EventListener
    public void on(RequestCrashed crash) {
        quietly(() -> failureAlertUseCase.report(crash));
    }

    @EventListener
    public void on(RequestRejected rejection) {
        quietly(() -> failureAlertUseCase.report(rejection));
    }

    @EventListener
    public void on(TaskCrashed crash) {
        quietly(() -> failureAlertUseCase.report(crash));
    }

    private void quietly(Runnable report) {
        try {
            report.run();
        } catch (RuntimeException e) {
            log.error("알림을 만들지 못했다", e);
        }
    }
}
