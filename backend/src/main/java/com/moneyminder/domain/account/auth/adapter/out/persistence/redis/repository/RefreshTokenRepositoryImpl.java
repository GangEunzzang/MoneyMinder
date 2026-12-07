package com.moneyminder.domain.account.auth.adapter.out.persistence.redis.repository;

import com.moneyminder.domain.account.auth.adapter.out.persistence.redis.entity.RefreshTokenRedis;
import com.moneyminder.domain.account.auth.application.port.out.RefreshTokenRepository;
import com.moneyminder.domain.account.auth.domain.RefreshToken;
import com.moneyminder.domain.account.auth.properties.TokenProperties;
import java.util.Optional;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Repository;

@RequiredArgsConstructor
@Repository
public class RefreshTokenRepositoryImpl implements RefreshTokenRepository {

    private final RefreshTokenRedisRepository refreshTokenRedisRepository;
    private final TokenProperties tokenProperties;

    @Override
    public Optional<RefreshToken> findByTokenValue(String tokenValue) {
        return refreshTokenRedisRepository.findById(tokenValue)
                .filter(stored -> stored.getUserId() != null)
                .map(RefreshTokenRedis::toDomain);
    }

    @Override
    public RefreshToken save(RefreshToken refreshToken) {
        refreshTokenRedisRepository.save(
                RefreshTokenRedis.from(refreshToken, tokenProperties.getRefreshTokenExpiry()));
        return refreshToken;
    }

    @Override
    public void delete(RefreshToken refreshToken) {
        refreshTokenRedisRepository.deleteById(refreshToken.getTokenValue());
    }

    @Override
    public void deleteAllByUserId(Long userId) {
        refreshTokenRedisRepository.deleteAll(refreshTokenRedisRepository.findByUserId(userId));
    }

    @Override
    public void deleteAllInBatch() {
        refreshTokenRedisRepository.deleteAll();
    }
}
