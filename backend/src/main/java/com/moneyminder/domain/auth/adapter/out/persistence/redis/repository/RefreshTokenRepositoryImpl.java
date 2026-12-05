package com.moneyminder.domain.auth.adapter.out.persistence.redis.repository;

import com.moneyminder.domain.auth.adapter.out.persistence.redis.entity.RefreshTokenRedis;
import com.moneyminder.domain.auth.application.port.out.RefreshTokenRepository;
import com.moneyminder.domain.auth.domain.RefreshToken;
import java.util.Optional;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Repository;

@RequiredArgsConstructor
@Repository
public class RefreshTokenRepositoryImpl implements RefreshTokenRepository {

    private final RefreshTokenRedisRepository refreshTokenRedisRepository;

    @Override
    public Optional<RefreshToken> findByTokenValue(String tokenValue) {
        return refreshTokenRedisRepository.findById(tokenValue)
                .filter(stored -> stored.getUserId() != null)
                .map(RefreshTokenRedis::toDomain);
    }

    @Override
    public RefreshToken save(RefreshToken refreshToken) {
        RefreshTokenRedis refreshTokenRedis = RefreshTokenRedis.from(refreshToken);
        refreshTokenRedisRepository.save(refreshTokenRedis);
        return refreshToken;
    }

    @Override
    public void delete(RefreshToken refreshToken) {
        refreshTokenRedisRepository.deleteById(refreshToken.getTokenValue());
    }

    @Override
    public void deleteAllInBatch() {
        refreshTokenRedisRepository.deleteAll();
    }
}
