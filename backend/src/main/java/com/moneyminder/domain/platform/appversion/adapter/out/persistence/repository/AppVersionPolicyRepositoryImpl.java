package com.moneyminder.domain.platform.appversion.adapter.out.persistence.repository;

import com.moneyminder.domain.platform.appversion.adapter.out.persistence.entity.AppVersionPolicyEntity;
import com.moneyminder.domain.platform.appversion.application.port.out.AppVersionPolicyRepository;
import com.moneyminder.domain.platform.appversion.domain.AppVersionPolicy;
import com.moneyminder.domain.platform.appversion.domain.type.AppPlatform;
import java.util.Optional;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Repository;

@RequiredArgsConstructor
@Repository
public class AppVersionPolicyRepositoryImpl implements AppVersionPolicyRepository {

    private final AppVersionPolicyJpaRepository jpaRepository;

    @Override
    public AppVersionPolicy save(AppVersionPolicy policy) {
        return jpaRepository.save(AppVersionPolicyEntity.from(policy)).toDomain();
    }

    @Override
    public Optional<AppVersionPolicy> findByPlatform(AppPlatform platform) {
        return jpaRepository.findByPlatform(platform).map(AppVersionPolicyEntity::toDomain);
    }
}
