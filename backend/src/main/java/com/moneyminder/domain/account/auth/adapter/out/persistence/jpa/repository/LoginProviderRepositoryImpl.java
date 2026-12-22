package com.moneyminder.domain.account.auth.adapter.out.persistence.jpa.repository;

import com.moneyminder.domain.account.auth.adapter.out.persistence.jpa.entity.LoginProviderEntity;
import com.moneyminder.domain.account.auth.application.port.out.LoginProviderRepository;
import com.moneyminder.domain.account.auth.domain.type.OAuthProvider;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Repository;

@RequiredArgsConstructor
@Repository
public class LoginProviderRepositoryImpl implements LoginProviderRepository {

    private final LoginProviderJpaRepository jpaRepository;

    @Override
    public List<OAuthProvider> findOpen() {
        return jpaRepository.findByOpenTrueOrderBySortOrder().stream()
                .map(LoginProviderEntity::getProvider)
                .toList();
    }
}
