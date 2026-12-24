package com.moneyminder.domain.platform.notification.application.port.out;

import com.moneyminder.domain.platform.notification.domain.DeviceToken;
import java.util.Optional;

public interface DeviceTokenRepository {

    DeviceToken save(DeviceToken deviceToken);

    void delete(DeviceToken deviceToken);

    Optional<DeviceToken> findByToken(String token);

    void deleteAllByUserId(Long userId);
}
