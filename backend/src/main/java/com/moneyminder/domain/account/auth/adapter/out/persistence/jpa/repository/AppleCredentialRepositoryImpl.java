package com.moneyminder.domain.account.auth.adapter.out.persistence.jpa.repository;

import com.moneyminder.domain.account.auth.adapter.out.persistence.jpa.entity.AppleCredentialEntity;
import com.moneyminder.domain.account.auth.application.port.out.AppleCredentialRepository;
import java.util.Optional;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Transactional;

@RequiredArgsConstructor
@Repository
public class AppleCredentialRepositoryImpl implements AppleCredentialRepository {

    private final AppleCredentialJpaRepository jpaRepository;

    @Transactional
    @Override
    public void save(Long userId, String refreshToken) {
        jpaRepository.findByUserId(userId)
                .ifPresentOrElse(
                        credential -> credential.replaceRefreshToken(refreshToken),
                        () -> jpaRepository.save(new AppleCredentialEntity(userId, refreshToken)));
    }

    @Override
    public Optional<String> findRefreshToken(Long userId) {
        return jpaRepository.findByUserId(userId).map(AppleCredentialEntity::getRefreshToken);
    }

    @Transactional
    @Override
    public void deleteByUserId(Long userId) {
        jpaRepository.deleteByUserId(userId);
    }
}
