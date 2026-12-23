package com.moneyminder.domain.account.auth.adapter.out.persistence.redis.repository;

import com.moneyminder.domain.account.auth.adapter.out.persistence.redis.entity.RefreshTokenRedis;
import com.moneyminder.domain.account.auth.application.port.out.RefreshTokenRepository;
import com.moneyminder.domain.account.auth.domain.RefreshToken;
import com.moneyminder.domain.account.auth.properties.TokenProperties;
import java.util.List;
import java.util.Optional;
import lombok.RequiredArgsConstructor;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.core.script.DefaultRedisScript;
import org.springframework.data.redis.core.script.RedisScript;
import org.springframework.stereotype.Repository;

@RequiredArgsConstructor
@Repository
public class RefreshTokenRepositoryImpl implements RefreshTokenRepository {

    private static final String KEY_PREFIX = RefreshTokenRedis.KEYSPACE + ":";
    private static final String LEGACY_KEY_PREFIX = "RefreshToken:";

    /** 겹친 요청이 서로의 토큰을 덮지 않게 비교와 교체를 한 번에 한다. */
    private static final RedisScript<String> ROTATE = new DefaultRedisScript<>("""
            local current = redis.call('HGET', KEYS[1], 'currentToken')
            if not current then return false end
            if current == ARGV[1] then
              redis.call('HSET', KEYS[1], 'previousToken', current)
              redis.call('HSET', KEYS[1], 'currentToken', ARGV[2])
              redis.call('PEXPIRE', KEYS[1], ARGV[3])
              return ARGV[2]
            end
            if redis.call('HGET', KEYS[1], 'previousToken') == ARGV[1] then return current end
            redis.call('DEL', KEYS[1])
            return false
            """, String.class);

    private final RefreshTokenRedisRepository refreshTokenRedisRepository;
    private final StringRedisTemplate stringRedisTemplate;
    private final TokenProperties tokenProperties;

    @Override
    public Optional<RefreshToken> findByLoginId(String loginId) {
        return refreshTokenRedisRepository.findById(loginId)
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
    public Optional<String> rotate(String loginId, String presented, String next) {
        return Optional.ofNullable(stringRedisTemplate.execute(ROTATE, List.of(KEY_PREFIX + loginId),
                presented, next, String.valueOf(tokenProperties.getRefreshTokenExpiry())));
    }

    @Override
    public void adoptLegacy(String loginId, String tokenValue) {
        Object userId = stringRedisTemplate.opsForHash().get(LEGACY_KEY_PREFIX + tokenValue, "userId");

        if (userId != null && Boolean.TRUE.equals(stringRedisTemplate.delete(LEGACY_KEY_PREFIX + tokenValue))) {
            save(RefreshToken.create(loginId, Long.valueOf(userId.toString()), tokenValue));
        }
    }

    @Override
    public void delete(RefreshToken refreshToken) {
        refreshTokenRedisRepository.deleteById(refreshToken.getLoginId());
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
