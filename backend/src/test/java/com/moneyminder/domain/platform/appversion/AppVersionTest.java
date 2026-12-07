package com.moneyminder.domain.platform.appversion;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.moneyminder.domain.platform.appversion.domain.AppVersion;
import com.moneyminder.domain.platform.appversion.domain.AppVersionPolicy;
import com.moneyminder.domain.platform.appversion.domain.type.AppPlatform;
import com.moneyminder.domain.platform.appversion.domain.type.UpdateStatus;
import com.moneyminder.global.exception.BaseException;
import com.moneyminder.global.exception.ResultCode;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;

class AppVersionTest {

    @DisplayName("버전은 숫자로 비교한다. 빠진 자리는 0 이고 빌드 꼬리는 버린다.")
    @ParameterizedTest
    @CsvSource({
            "1.10.0, 1.9.0, 1",
            "1.9.0, 1.10.0, -1",
            "2.0.0, 1.99.99, 1",
            "1.2, 1.2.0, 0",
            "1, 1.0.0, 0",
            "1.2.3-beta.1, 1.2.3, 0",
            "1.2.3+45, 1.2.3, 0",
            "'1.2.3 (45)', 1.2.3, 0",
            "1.2.3.4, 1.2.3, 0",
            "' 1.2.4 ', 1.2.3, 1",
            "01.02.03, 1.2.3, 0"
    })
    void compare(String left, String right, int expected) {
        assertThat(Integer.signum(AppVersion.parse(left).compareTo(AppVersion.parse(right)))).isEqualTo(expected);
    }

    @DisplayName("버전으로 읽을 수 없는 값은 거부한다.")
    @ParameterizedTest
    @ValueSource(strings = {"", " ", "abc", "v1.2.3", "1..2", ".1.2", "1.2.x", "-1.0.0", "1,2,3", "999999.0.0"})
    void malformed(String value) {
        assertThatThrownBy(() -> AppVersion.parse(value))
                .isInstanceOf(BaseException.class)
                .hasMessage(ResultCode.APP_VERSION_INVALID.getMessage());
    }

    @DisplayName("값이 없으면 거부한다.")
    @Test
    void nullVersion() {
        assertThatThrownBy(() -> AppVersion.parse(null)).isInstanceOf(BaseException.class);
    }

    @DisplayName("최소 지원 버전보다 낮으면 강제, 최신보다 낮으면 권고, 그 밖은 그대로 둔다.")
    @ParameterizedTest
    @CsvSource({
            "1.1.9, FORCE",
            "0.9.0, FORCE",
            "1.2.0, RECOMMEND",
            "1.4.9, RECOMMEND",
            "1.5.0, OK",
            "1.5.0+99, OK",
            "2.0.0, OK"
    })
    void status(String installed, UpdateStatus expected) {
        AppVersionPolicy policy = policy("1.2.0", "1.5.0");

        assertThat(policy.statusOf(AppVersion.parse(installed))).isEqualTo(expected);
    }

    @DisplayName("최소 지원 버전을 최신보다 높게 잘못 넣어도 그 사이 버전은 강제다.")
    @Test
    void misconfiguredPolicyStillForces() {
        AppVersionPolicy policy = policy("2.0.0", "1.5.0");

        assertThat(policy.statusOf(AppVersion.parse("1.7.0"))).isEqualTo(UpdateStatus.FORCE);
        assertThat(policy.statusOf(AppVersion.parse("2.0.0"))).isEqualTo(UpdateStatus.OK);
    }

    @DisplayName("안내 문구는 상태에 맞는 것만 나간다.")
    @Test
    void message() {
        AppVersionPolicy policy = policy("1.2.0", "1.5.0");

        assertThat(policy.messageFor(UpdateStatus.FORCE)).isEqualTo("강제 문구");
        assertThat(policy.messageFor(UpdateStatus.RECOMMEND)).isEqualTo("권고 문구");
        assertThat(policy.messageFor(UpdateStatus.OK)).isNull();
    }

    @DisplayName("플랫폼은 대소문자를 가리지 않고, 모르는 값은 거부한다.")
    @Test
    void platform() {
        assertThat(AppPlatform.fromValue("ios")).isEqualTo(AppPlatform.IOS);
        assertThat(AppPlatform.fromValue(" Android ")).isEqualTo(AppPlatform.ANDROID);
        assertThatThrownBy(() -> AppPlatform.fromValue("web"))
                .isInstanceOf(BaseException.class)
                .hasMessage(ResultCode.APP_PLATFORM_INVALID.getMessage());
        assertThatThrownBy(() -> AppPlatform.fromValue(null)).isInstanceOf(BaseException.class);
    }

    private AppVersionPolicy policy(String min, String latest) {
        return AppVersionPolicy.builder()
                .platform(AppPlatform.IOS)
                .minSupportedVersion(AppVersion.parse(min))
                .latestVersion(AppVersion.parse(latest))
                .forceMessage("강제 문구")
                .recommendMessage("권고 문구")
                .build();
    }
}
