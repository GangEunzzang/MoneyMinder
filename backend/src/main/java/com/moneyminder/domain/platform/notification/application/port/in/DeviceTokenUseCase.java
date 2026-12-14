package com.moneyminder.domain.platform.notification.application.port.in;

import com.moneyminder.domain.platform.notification.application.port.in.dto.request.DeviceTokenServiceWithdrawReq;
import com.moneyminder.domain.platform.notification.domain.type.DevicePlatform;

public interface DeviceTokenUseCase {

    void register(Long userId, String token, DevicePlatform platform);

    void unregister(Long userId, String token);

    void deleteAllByUser(DeviceTokenServiceWithdrawReq request);
}
