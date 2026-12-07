package com.moneyminder.domain.account.user.adapter.out.notification;

import com.moneyminder.domain.account.user.application.port.out.OwnedDataEraser;
import com.moneyminder.domain.platform.notification.application.port.in.DeviceTokenUseCase;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

@RequiredArgsConstructor
@Component
public class UserDeviceTokenEraserAdapter implements OwnedDataEraser {

    private final DeviceTokenUseCase deviceTokenUseCase;

    @Override
    public void eraseAllOf(Long userId) {
        deviceTokenUseCase.deleteAllByUser(userId);
    }
}
