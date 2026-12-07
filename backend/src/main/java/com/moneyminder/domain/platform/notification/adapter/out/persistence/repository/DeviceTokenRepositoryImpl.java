package com.moneyminder.domain.platform.notification.adapter.out.persistence.repository;

import com.moneyminder.domain.platform.notification.adapter.out.persistence.entity.DeviceTokenEntity;
import com.moneyminder.domain.platform.notification.application.port.out.DeviceTokenRepository;
import com.moneyminder.domain.platform.notification.domain.DeviceToken;
import java.util.List;
import java.util.Optional;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Repository;

@RequiredArgsConstructor
@Repository
public class DeviceTokenRepositoryImpl implements DeviceTokenRepository {

    private final DeviceTokenJpaRepository jpaRepository;

    @Override
    public DeviceToken save(DeviceToken deviceToken) {
        return jpaRepository.save(DeviceTokenEntity.from(deviceToken)).toDomain();
    }

    @Override
    public void delete(DeviceToken deviceToken) {
        jpaRepository.delete(DeviceTokenEntity.from(deviceToken));
    }

    @Override
    public void deleteAllInBatch() {
        jpaRepository.deleteAllInBatch();
    }

    @Override
    public Optional<DeviceToken> findByToken(String token) {
        return jpaRepository.findByToken(token).map(DeviceTokenEntity::toDomain);
    }

    @Override
    public List<DeviceToken> findByUserId(Long userId) {
        return jpaRepository.findByUserId(userId).stream()
                .map(DeviceTokenEntity::toDomain)
                .toList();
    }

    @Override
    public void deleteAllByUserId(Long userId) {
        jpaRepository.deleteAllByUserId(userId);
    }
}
