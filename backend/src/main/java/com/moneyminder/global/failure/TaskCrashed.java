package com.moneyminder.global.failure;

/** 요청 밖(비동기 · 예약 작업)에서 난 오류. 예외 메시지를 담지 않는 이유는 {@link RequestCrashed} 와 같다. */
public record TaskCrashed(String traceId, String task, String errorType, String thrownAt) {

    public static TaskCrashed of(String traceId, String task, Throwable exception) {
        return new TaskCrashed(traceId, task, exception.getClass().getSimpleName(), ThrownAt.of(exception));
    }
}
