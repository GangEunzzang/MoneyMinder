package com.moneyminder.domain.account.auth.adapter.out.persistence.redis.repository;

import com.moneyminder.domain.account.auth.adapter.out.jwt.TokenProperties;
import com.moneyminder.domain.account.auth.adapter.out.persistence.redis.entity.WithdrawnUserRedis;
import com.moneyminder.domain.account.auth.application.port.out.WithdrawnUserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Repository;

@RequiredArgsConstructor
@Repository
public class WithdrawnUserRepositoryImpl implements WithdrawnUserRepository {

    private final WithdrawnUserRedisRepository withdrawnUserRedisRepository;
    private final TokenProperties tokenProperties;

    // 액세스 토큰이 살아 있을 수 있는 동안만 남긴다. 사용자 id 는 다시 쓰이지 않는다
    @Override
    public void save(Long userId) {
        withdrawnUserRedisRepository.save(new WithdrawnUserRedis(userId, tokenProperties.getAccessTokenExpiry()));
    }

    @Override
    public boolean exists(Long userId) {
        return withdrawnUserRedisRepository.existsById(userId);
    }
}
