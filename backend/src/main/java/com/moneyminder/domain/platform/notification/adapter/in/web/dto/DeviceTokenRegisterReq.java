package com.moneyminder.domain.platform.notification.adapter.in.web.dto;

import com.moneyminder.domain.platform.notification.application.port.in.dto.request.DeviceTokenServiceRegisterReq;
import com.moneyminder.domain.platform.notification.domain.type.DevicePlatform;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.Builder;

@Builder
public record DeviceTokenRegisterReq(

        @NotBlank
        String token,

        @NotNull
        DevicePlatform platform
) {

    public DeviceTokenServiceRegisterReq toService(Long userId) {
        return DeviceTokenServiceRegisterReq.builder()
                .userId(userId)
                .token(token)
                .platform(platform)
                .build();
    }
}
