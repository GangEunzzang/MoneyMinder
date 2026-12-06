package com.moneyminder.global.util;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.ArrayList;
import java.util.List;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

class SnowflakeIdUtilTest {

    @DisplayName("여러 스레드가 동시에 뽑아도 같은 식별자가 나오지 않는다.")
    @Test
    void whenGeneratedConcurrently_thenAllUnique() throws Exception {
        int threads = 8;
        int idsPerThread = 20_000;
        SnowflakeIdUtil generator = new SnowflakeIdUtil(1, 1);
        Set<Long> ids = ConcurrentHashMap.newKeySet();
        ExecutorService pool = Executors.newFixedThreadPool(threads);
        CountDownLatch ready = new CountDownLatch(threads);
        CountDownLatch start = new CountDownLatch(1);

        try {
            List<Future<?>> results = new ArrayList<>();
            for (int i = 0; i < threads; i++) {
                results.add(pool.submit(() -> {
                    ready.countDown();
                    start.await();

                    for (int count = 0; count < idsPerThread; count++) {
                        ids.add(generator.nextId());
                    }

                    return null;
                }));
            }

            assertThat(ready.await(10, TimeUnit.SECONDS)).isTrue();
            start.countDown();

            for (Future<?> result : results) {
                result.get(60, TimeUnit.SECONDS);
            }

            assertThat(ids).hasSize(threads * idsPerThread);
        } finally {
            pool.shutdownNow();
            assertThat(pool.awaitTermination(10, TimeUnit.SECONDS)).isTrue();
        }
    }
}
