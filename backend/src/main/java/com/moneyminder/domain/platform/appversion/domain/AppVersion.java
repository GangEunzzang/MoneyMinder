package com.moneyminder.domain.platform.appversion.domain;

import com.moneyminder.global.exception.BaseException;
import com.moneyminder.global.exception.ResultCode;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * 앱 버전. 숫자 세 자리만 비교하고 넷째 자리와 빌드 꼬리(-beta, +45, (45))는 버린다.
 * 문자열로 비교하면 1.10.0 이 1.9.0 보다 작아진다.
 */
public record AppVersion(int major, int minor, int patch) implements Comparable<AppVersion> {

    private static final Pattern FORMAT =
            Pattern.compile("^(\\d{1,5})(?:\\.(\\d{1,5}))?(?:\\.(\\d{1,5}))?(?:\\.\\d+)*(?:[\\-+ (].*)?$");

    public static AppVersion parse(String value) {
        Matcher matcher = FORMAT.matcher(value == null ? "" : value.trim());

        if (!matcher.matches()) {
            throw new BaseException(ResultCode.APP_VERSION_INVALID);
        }

        return new AppVersion(part(matcher.group(1)), part(matcher.group(2)), part(matcher.group(3)));
    }

    private static int part(String digits) {
        return digits == null ? 0 : Integer.parseInt(digits);
    }

    public boolean isOlderThan(AppVersion other) {
        return compareTo(other) < 0;
    }

    @Override
    public int compareTo(AppVersion other) {
        if (major != other.major) {
            return Integer.compare(major, other.major);
        }

        if (minor != other.minor) {
            return Integer.compare(minor, other.minor);
        }

        return Integer.compare(patch, other.patch);
    }

    @Override
    public String toString() {
        return major + "." + minor + "." + patch;
    }
}
