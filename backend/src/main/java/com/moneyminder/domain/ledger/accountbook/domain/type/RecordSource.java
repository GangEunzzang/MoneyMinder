package com.moneyminder.domain.ledger.accountbook.domain.type;

import com.moneyminder.global.exception.BaseException;
import com.moneyminder.global.exception.ResultCode;
import java.util.Arrays;
import java.util.regex.Pattern;

public enum RecordSource {
    MANUAL,
    RECURRING,
    NOTIFICATION,
    PASTE,
    SHORTCUT;

    private static final Pattern OCCURRENCE_KEY = Pattern.compile("r1\\.\\d+\\.\\d{4}-\\d{2}");

    /** 고정지출 자동기록은 서버가 만든다. 기기가 끊긴 사이 대신 적은 것은 회차 열쇠가 있어야 받는다. */
    public static RecordSource fromClient(String value, String captureKey) {
        if (value == null || value.isBlank()) {
            return MANUAL;
        }

        return Arrays.stream(values())
                .filter(source -> source.name().equals(value))
                .filter(source -> source != RECURRING || isOccurrenceKey(captureKey))
                .findFirst()
                .orElseThrow(() -> new BaseException(ResultCode.INVALID_INPUT_VALUE));
    }

    private static boolean isOccurrenceKey(String captureKey) {
        return captureKey != null && OCCURRENCE_KEY.matcher(captureKey).matches();
    }

    public boolean isCaptured() {
        return this == NOTIFICATION || this == PASTE || this == SHORTCUT;
    }
}
