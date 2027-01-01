package com.moneyminder.global.failure;

import java.util.UUID;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.aop.interceptor.AsyncUncaughtExceptionHandler;
import org.springframework.boot.task.ThreadPoolTaskSchedulerCustomizer;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.annotation.AsyncConfigurer;

@Slf4j
@Configuration(proxyBeanMethods = false)
@RequiredArgsConstructor
public class TaskFailureConfig implements AsyncConfigurer {

    private final ApplicationEventPublisher events;

    @Override
    public AsyncUncaughtExceptionHandler getAsyncUncaughtExceptionHandler() {
        return (exception, method, params) ->
                publish(method.getDeclaringClass().getSimpleName() + "." + method.getName(), exception);
    }

    @Bean
    ThreadPoolTaskSchedulerCustomizer scheduledFailureCustomizer() {
        return scheduler -> scheduler.setErrorHandler(exception -> publish("예약 작업", exception));
    }

    private void publish(String task, Throwable exception) {
        String traceId = UUID.randomUUID().toString().substring(0, 8);
        log.error("처리하지 못한 예외 [{}]: {}", traceId, task, exception);
        events.publishEvent(TaskCrashed.of(traceId, task, exception));
    }
}
