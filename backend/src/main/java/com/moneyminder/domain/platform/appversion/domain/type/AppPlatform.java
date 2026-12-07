package com.moneyminder.domain.platform.appversion.domain.type;

import com.moneyminder.global.exception.BaseException;
import com.moneyminder.global.exception.ResultCode;
import java.util.Arrays;

public enum AppPlatform {

    IOS,
    ANDROID;

    public static AppPlatform fromValue(String value) {
        String wanted = value == null ? "" : value.trim();

        return Arrays.stream(values())
                .filter(platform -> platform.name().equalsIgnoreCase(wanted))
                .findFirst()
                .orElseThrow(() -> new BaseException(ResultCode.APP_PLATFORM_INVALID));
    }
}
