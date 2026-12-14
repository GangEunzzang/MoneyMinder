package com.moneyminder.domain.platform.notification.adapter.in.event;

import com.moneyminder.domain.account.user.domain.event.UserEvent;
import com.moneyminder.domain.platform.notification.application.port.in.DeviceTokenUseCase;
import com.moneyminder.domain.platform.notification.application.port.in.dto.request.DeviceTokenServiceWithdrawReq;
import lombok.RequiredArgsConstructor;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Component;

@RequiredArgsConstructor
@Component
public class UserWithdrawnDeviceTokenListener {

    private final DeviceTokenUseCase deviceTokenUseCase;

    @EventListener
    public void on(UserEvent.Withdrawn event) {
        deviceTokenUseCase.deleteAllByUser(DeviceTokenServiceWithdrawReq.builder()
                .userId(event.userId())
                .build());
    }
}
