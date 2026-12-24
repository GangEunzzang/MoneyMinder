package com.moneyminder.domain.platform.notification.application.port.in;

import com.moneyminder.domain.platform.notification.application.port.in.dto.request.DeviceTokenServiceRegisterReq;
import com.moneyminder.domain.platform.notification.application.port.in.dto.request.DeviceTokenServiceWithdrawReq;

public interface DeviceTokenUseCase {

    void register(DeviceTokenServiceRegisterReq request);

    void unregister(Long userId, String token);

    void deleteAllByUser(DeviceTokenServiceWithdrawReq request);
}
