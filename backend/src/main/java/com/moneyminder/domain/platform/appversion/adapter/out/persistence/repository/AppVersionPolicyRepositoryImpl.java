package com.moneyminder.domain.platform.appversion.adapter.out.persistence.repository;

import com.moneyminder.domain.platform.appversion.adapter.out.persistence.entity.AppVersionPolicyEntity;
import com.moneyminder.domain.platform.appversion.application.port.out.AppVersionPolicyRepository;
import com.moneyminder.domain.platform.appversion.domain.AppVersionPolicy;
import com.moneyminder.domain.platform.appversion.domain.type.AppPlatform;
import com.moneyminder.global.exception.BaseException;
import java.util.Optional;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Repository;

@Slf4j
@RequiredArgsConstructor
@Repository
public class AppVersionPolicyRepositoryImpl implements AppVersionPolicyRepository {

    private final AppVersionPolicyJpaRepository jpaRepository;

    @Override
    public Optional<AppVersionPolicy> findByPlatform(AppPlatform platform) {
        return jpaRepository.findByPlatform(platform).flatMap(this::readable);
    }

    // 운영자가 손으로 고치는 행이다. 잘못 적힌 버전 때문에 그 플랫폼의 확인 요청이 전부 거절되면 안 된다
    private Optional<AppVersionPolicy> readable(AppVersionPolicyEntity entity) {
        try {
            return Optional.of(entity.toDomain());
        } catch (BaseException e) {
            log.error("앱 버전 정책을 읽을 수 없어 없는 것으로 본다: {}", entity.getPlatform(), e);
            return Optional.empty();
        }
    }
}
