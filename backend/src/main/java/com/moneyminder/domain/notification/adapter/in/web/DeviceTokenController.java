package com.moneyminder.domain.notification.adapter.in.web;

import com.moneyminder.domain.notification.adapter.in.web.dto.DeviceTokenRegisterReq;
import com.moneyminder.domain.notification.application.port.in.DeviceTokenUseCase;
import com.moneyminder.global.annotation.CurrentUserEmail;
import com.moneyminder.global.response.DataResponse;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@Slf4j
@RequiredArgsConstructor
@RequestMapping("/api/v1/device-tokens")
@RestController
public class DeviceTokenController {

    private final DeviceTokenUseCase deviceTokenUseCase;

    @PostMapping
    public DataResponse<Void> register(@CurrentUserEmail String email,
            @Valid @RequestBody DeviceTokenRegisterReq request) {
        deviceTokenUseCase.register(email, request.token(), request.platform());

        return DataResponse.empty();
    }

    @DeleteMapping("/{token}")
    public DataResponse<Void> unregister(@CurrentUserEmail String email, @PathVariable String token) {
        deviceTokenUseCase.unregister(email, token);

        return DataResponse.empty();
    }
}
