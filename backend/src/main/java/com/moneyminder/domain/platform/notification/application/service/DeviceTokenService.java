package com.moneyminder.domain.platform.notification.application.service;

import com.moneyminder.domain.platform.notification.application.port.in.DeviceTokenUseCase;
import com.moneyminder.domain.platform.notification.application.port.in.dto.request.DeviceTokenServiceRegisterReq;
import com.moneyminder.domain.platform.notification.application.port.in.dto.request.DeviceTokenServiceWithdrawReq;
import com.moneyminder.domain.platform.notification.application.port.out.DeviceTokenRepository;
import com.moneyminder.domain.platform.notification.domain.DeviceToken;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Slf4j
@RequiredArgsConstructor
@Service
public class DeviceTokenService implements DeviceTokenUseCase {

    private final DeviceTokenRepository deviceTokenRepository;

    /**
     * 같은 토큰이 다시 오면 새로 만들지 않는다. 행이 둘이면 같은 기기에 두 번 보낸다.
     */
    @Override
    @Transactional
    public void register(DeviceTokenServiceRegisterReq request) {
        DeviceToken deviceToken = deviceTokenRepository.findByToken(request.token())
                .map(existing -> {
                    existing.claimBy(request.userId(), request.platform());
                    return existing;
                })
                .orElseGet(request::toDomain);

        deviceTokenRepository.save(deviceToken);
    }

    @Override
    @Transactional
    public void unregister(Long userId, String token) {
        deviceTokenRepository.findByToken(token)
                .filter(deviceToken -> deviceToken.isOwnedBy(userId))
                .ifPresent(deviceTokenRepository::delete);
    }

    @Transactional
    @Override
    public void deleteAllByUser(DeviceTokenServiceWithdrawReq request) {
        deviceTokenRepository.deleteAllByUserId(request.userId());
    }
}
