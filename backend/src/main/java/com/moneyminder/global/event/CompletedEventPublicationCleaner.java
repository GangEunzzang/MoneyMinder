package com.moneyminder.global.event;

import java.time.Duration;
import lombok.RequiredArgsConstructor;
import org.springframework.modulith.events.CompletedEventPublications;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/**
 * Modulith 1.2 는 전달을 마친 발행 기록을 지우지 않는다. 두면 event_publication 이 끝없이 자란다.
 */
@RequiredArgsConstructor
@Component
public class CompletedEventPublicationCleaner {

    static final Duration RETENTION = Duration.ofDays(7);

    private final CompletedEventPublications completedEventPublications;

    @Scheduled(cron = "0 0 4 * * *", zone = "Asia/Seoul")
    public void deleteOldCompleted() {
        completedEventPublications.deletePublicationsOlderThan(RETENTION);
    }
}
