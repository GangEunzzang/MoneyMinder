package com.moneyminder.global.failure;

import java.util.Arrays;

/** 예외 메시지에는 사용자가 넣은 값이 섞일 수 있어 담지 않는다. traceId 로 서버 로그를 찾는다. */
public record RequestCrashed(String traceId, String method, String path, String errorType, String thrownAt) {

    private static final String OUR_CODE = "com.moneyminder.";

    public static RequestCrashed of(String traceId, String method, String path, Exception exception) {
        return new RequestCrashed(traceId, method, path, exception.getClass().getSimpleName(), thrownAt(exception));
    }

    private static String thrownAt(Exception exception) {
        return Arrays.stream(exception.getStackTrace())
                .filter(frame -> frame.getClassName().startsWith(OUR_CODE) && frame.getLineNumber() > 0)
                .findFirst()
                .map(frame -> frame.getFileName() + ":" + frame.getLineNumber())
                .orElse("외부 코드");
    }
}
