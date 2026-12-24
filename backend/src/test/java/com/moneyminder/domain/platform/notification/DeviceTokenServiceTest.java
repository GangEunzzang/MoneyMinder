package com.moneyminder.domain.platform.notification;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.moneyminder.domain.platform.notification.adapter.out.persistence.repository.DeviceTokenJpaRepository;
import com.moneyminder.domain.platform.notification.application.port.in.dto.request.DeviceTokenServiceRegisterReq;
import com.moneyminder.domain.platform.notification.application.port.out.DeviceTokenRepository;
import com.moneyminder.domain.platform.notification.application.service.DeviceTokenService;
import com.moneyminder.domain.platform.notification.domain.DeviceToken;
import com.moneyminder.domain.platform.notification.domain.type.DevicePlatform;
import com.moneyminder.global.exception.BaseException;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;

@SpringBootTest
class DeviceTokenServiceTest {

    private static final Long USER_ID = 9001L;
    private static final String TOKEN = "ExponentPushToken[aaaaaaaaaaaaaaaaaaaaaa]";

    @Autowired
    private DeviceTokenService deviceTokenService;

    @Autowired
    private DeviceTokenRepository deviceTokenRepository;

    @Autowired
    private DeviceTokenJpaRepository deviceTokenJpaRepository;

    @BeforeEach
    void setUp() {
        deviceTokenJpaRepository.deleteAllInBatch();
    }

    @Nested
    class 등록 {

        @DisplayName("토큰을 등록하면 조회할 수 있다.")
        @Test
        void whenRegister_thenFindable() {
            deviceTokenService.register(new DeviceTokenServiceRegisterReq(USER_ID, TOKEN, DevicePlatform.IOS));

            DeviceToken saved = deviceTokenRepository.findByToken(TOKEN).orElseThrow();

            assertThat(saved.getUserId()).isEqualTo(USER_ID);
            assertThat(saved.getPlatform()).isEqualTo(DevicePlatform.IOS);
        }

        /** 행이 둘이면 같은 기기에 푸시를 두 번 보낸다. */
        @DisplayName("같은 토큰을 다시 등록해도 행이 늘지 않는다.")
        @Test
        void whenRegisterTwice_thenSingleRow() {
            deviceTokenService.register(new DeviceTokenServiceRegisterReq(USER_ID, TOKEN, DevicePlatform.IOS));
            deviceTokenService.register(new DeviceTokenServiceRegisterReq(USER_ID, TOKEN, DevicePlatform.IOS));

            assertThat(deviceTokenJpaRepository.findByUserId(USER_ID)).hasSize(1);
        }

        @DisplayName("기기를 넘겨받으면 그 토큰은 새 주인의 것이 된다.")
        @Test
        void whenOtherUserRegistersSameToken_thenOwnerChanges() {
            deviceTokenService.register(new DeviceTokenServiceRegisterReq(USER_ID, TOKEN, DevicePlatform.IOS));
            deviceTokenService.register(new DeviceTokenServiceRegisterReq(9101L, TOKEN, DevicePlatform.IOS));

            assertThat(deviceTokenJpaRepository.findByUserId(USER_ID)).isEmpty();
            assertThat(deviceTokenRepository.findByToken(TOKEN).orElseThrow().getUserId())
                    .isEqualTo(9101L);
        }
    }

    @Nested
    class 해제 {

        @DisplayName("등록을 해제하면 사라진다.")
        @Test
        void whenUnregister_thenGone() {
            deviceTokenService.register(new DeviceTokenServiceRegisterReq(USER_ID, TOKEN, DevicePlatform.IOS));
            deviceTokenService.unregister(USER_ID, TOKEN);

            assertThat(deviceTokenRepository.findByToken(TOKEN)).isEmpty();
        }

        @DisplayName("남의 토큰은 해제하지 못한다.")
        @Test
        void whenOtherUser_thenKept() {
            deviceTokenService.register(new DeviceTokenServiceRegisterReq(USER_ID, TOKEN, DevicePlatform.IOS));
            deviceTokenService.unregister(9102L, TOKEN);

            assertThat(deviceTokenRepository.findByToken(TOKEN)).isPresent();
        }
    }

    @Nested
    class 소유권 {

        @DisplayName("남의 기기 토큰은 건드릴 수 없다.")
        @Test
        void whenNotOwner_thenThrow() {
            DeviceToken token = DeviceToken.register(USER_ID, TOKEN, DevicePlatform.IOS);

            assertThatThrownBy(() -> token.validateOwner(9102L))
                    .isInstanceOf(BaseException.class);
        }
    }
}
