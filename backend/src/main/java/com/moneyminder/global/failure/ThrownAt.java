package com.moneyminder.global.failure;

import java.util.Arrays;

/** 우리 코드에서 처음 나오는 위치. 프록시가 만든 줄 번호 없는 틀은 건너뛴다. */
final class ThrownAt {

    private static final String OUR_CODE = "com.moneyminder.";

    private ThrownAt() {
    }

    static String of(Throwable exception) {
        return Arrays.stream(exception.getStackTrace())
                .filter(frame -> frame.getClassName().startsWith(OUR_CODE) && frame.getLineNumber() > 0)
                .findFirst()
                .map(frame -> frame.getFileName() + ":" + frame.getLineNumber())
                .orElse("외부 코드");
    }
}
