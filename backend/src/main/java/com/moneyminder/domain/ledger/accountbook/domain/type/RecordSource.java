package com.moneyminder.domain.ledger.accountbook.domain.type;

import com.moneyminder.global.exception.BaseException;
import com.moneyminder.global.exception.ResultCode;
import java.util.Arrays;

public enum RecordSource {
    MANUAL,
    RECURRING,
    NOTIFICATION,
    PASTE,
    SHORTCUT;

    /** 고정지출 자동기록은 서버만 만든다. 클라이언트가 그 출처를 자칭할 수 없다. */
    public static RecordSource fromClient(String value) {
        if (value == null || value.isBlank()) {
            return MANUAL;
        }

        return Arrays.stream(values())
                .filter(source -> source != RECURRING && source.name().equals(value))
                .findFirst()
                .orElseThrow(() -> new BaseException(ResultCode.INVALID_INPUT_VALUE));
    }

    public boolean isCaptured() {
        return this == NOTIFICATION || this == PASTE || this == SHORTCUT;
    }
}
