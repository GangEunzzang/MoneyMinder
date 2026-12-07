package com.moneyminder.domain.platform.appversion.adapter.out.persistence.repository;

import com.moneyminder.domain.platform.appversion.adapter.out.persistence.entity.AppVersionPolicyEntity;
import com.moneyminder.domain.platform.appversion.domain.type.AppPlatform;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface AppVersionPolicyJpaRepository extends JpaRepository<AppVersionPolicyEntity, Long> {

    Optional<AppVersionPolicyEntity> findByPlatform(AppPlatform platform);
}
