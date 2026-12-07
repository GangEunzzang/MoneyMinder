package com.moneyminder.domain.platform.notification.domain;

import com.moneyminder.domain.platform.notification.domain.type.DevicePlatform;
import com.moneyminder.global.exception.BaseException;
import com.moneyminder.global.exception.ResultCode;
import lombok.Builder;
import lombok.Getter;
import org.springframework.util.Assert;

/**
 * 서버가 푸시를 보내려면 기기를 알아야 한다. 지금은 알림을 앱이 직접 쏘므로
 * 여기 쌓이기만 하고 쓰이지 않는다 ([[DECISIONS#BD12]]) — 발송기를 붙일 때 앱은 고치지 않는다.
 */
@Getter
public class DeviceToken {

    private final Long id;
    private final String token;
    private Long userId;
    private DevicePlatform platform;

    @Builder
    private DeviceToken(Long id, Long userId, String token, DevicePlatform platform) {
        Assert.notNull(userId, "userId must not be null");
        Assert.hasText(token, "token must not be empty");
        Assert.notNull(platform, "platform must not be null");

        this.id = id;
        this.userId = userId;
        this.token = token;
        this.platform = platform;
    }

    public static DeviceToken register(Long userId, String token, DevicePlatform platform) {
        return DeviceToken.builder()
                .userId(userId)
                .token(token)
                .platform(platform)
                .build();
    }

    /**
     * 같은 기기가 앱을 지웠다 깔면 토큰은 같다. 행을 새로 만들면 같은 기기에 두 번 보내게 된다.
     */
    public void refresh(DevicePlatform platform) {
        this.platform = platform;
    }

    /**
     * 한 기기를 다른 사람이 쓰기 시작한 경우. 행을 지우고 새로 만들면
     * JPA 가 insert 를 delete 보다 먼저 흘려보내 unique 제약에 걸린다.
     */
    public void transferTo(Long userId, DevicePlatform platform) {
        Assert.notNull(userId, "userId must not be null");

        this.userId = userId;
        this.platform = platform;
    }

    public boolean isOwnedBy(Long userId) {
        return this.userId.equals(userId);
    }

    public void validateOwner(Long userId) {
        if (!isOwnedBy(userId)) {
            throw new BaseException(ResultCode.DEVICE_TOKEN_FORBIDDEN);
        }
    }
}
