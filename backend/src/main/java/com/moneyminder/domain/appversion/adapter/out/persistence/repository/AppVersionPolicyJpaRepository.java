package com.moneyminder.domain.appversion.adapter.out.persistence.repository;

import com.moneyminder.domain.appversion.adapter.out.persistence.entity.AppVersionPolicyEntity;
import com.moneyminder.domain.appversion.domain.type.AppPlatform;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface AppVersionPolicyJpaRepository extends JpaRepository<AppVersionPolicyEntity, Long> {

    Optional<AppVersionPolicyEntity> findByPlatform(AppPlatform platform);
}
