package com.moneyminder.domain.platform.notification.application.port.in.dto.request;

import com.moneyminder.domain.platform.notification.domain.DeviceToken;
import com.moneyminder.domain.platform.notification.domain.type.DevicePlatform;
import lombok.Builder;

@Builder
public record DeviceTokenServiceRegisterReq(Long userId, String token, DevicePlatform platform) {

    public DeviceToken toDomain() {
        return DeviceToken.register(userId, token, platform);
    }
}
