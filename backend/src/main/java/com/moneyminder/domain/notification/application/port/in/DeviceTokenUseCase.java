package com.moneyminder.domain.notification.application.port.in;

import com.moneyminder.domain.notification.domain.type.DevicePlatform;

public interface DeviceTokenUseCase {

    void register(String email, String token, DevicePlatform platform);

    void unregister(String email, String token);
}
