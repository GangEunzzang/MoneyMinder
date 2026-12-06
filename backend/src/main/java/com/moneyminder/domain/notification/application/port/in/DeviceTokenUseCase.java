package com.moneyminder.domain.notification.application.port.in;

import com.moneyminder.domain.notification.domain.type.DevicePlatform;

public interface DeviceTokenUseCase {

    void register(Long userId, String token, DevicePlatform platform);

    void unregister(Long userId, String token);

    void deleteAllByUser(Long userId);
}
