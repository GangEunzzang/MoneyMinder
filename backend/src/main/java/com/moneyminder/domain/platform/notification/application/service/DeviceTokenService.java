package com.moneyminder.domain.platform.notification.application.service;

import com.moneyminder.domain.platform.notification.application.port.in.DeviceTokenUseCase;
import com.moneyminder.domain.platform.notification.application.port.in.dto.request.DeviceTokenServiceWithdrawReq;
import com.moneyminder.domain.platform.notification.application.port.out.DeviceTokenRepository;
import com.moneyminder.domain.platform.notification.domain.DeviceToken;
import com.moneyminder.domain.platform.notification.domain.type.DevicePlatform;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Slf4j
@RequiredArgsConstructor
@Service
public class DeviceTokenService implements DeviceTokenUseCase {

    private final DeviceTokenRepository deviceTokenRepository;

    @Override
    /**
     * 같은 토큰이 다시 오면 새로 만들지 않는다. 행이 둘이면 같은 기기에 두 번 보낸다.
     * 계정이 바뀌었다면 그 토큰은 이제 새 계정의 것이다 — 기기를 넘겨준 경우다.
     */
    @Transactional
    public void register(Long userId, String token, DevicePlatform platform) {
        deviceTokenRepository.findByToken(token)
                .ifPresentOrElse(
                        existing -> {
                            if (existing.isOwnedBy(userId)) {
                                existing.refresh(platform);
                            } else {
                                existing.transferTo(userId, platform);
                            }

                            deviceTokenRepository.save(existing);
                        },
                        () -> deviceTokenRepository.save(DeviceToken.register(userId, token, platform)));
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
