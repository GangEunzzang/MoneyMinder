package com.moneyminder.domain.account.auth.adapter.out.persistence.redis.repository;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.moneyminder.domain.account.auth.application.port.out.LoginCodeRepository;
import com.moneyminder.domain.account.auth.domain.LoginGrant;
import com.moneyminder.domain.account.auth.domain.SocialProfile;
import com.moneyminder.domain.account.auth.domain.type.OAuthProvider;
import java.time.Duration;
import java.util.List;
import java.util.Optional;
import lombok.RequiredArgsConstructor;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.core.script.DefaultRedisScript;
import org.springframework.data.redis.core.script.RedisScript;
import org.springframework.stereotype.Repository;

@RequiredArgsConstructor
@Repository
public class LoginCodeRepositoryImpl implements LoginCodeRepository {

    private static final String KEY_PREFIX = "LoginCode:";
    private static final Duration TIME_TO_LIVE = Duration.ofSeconds(60);

    // 읽기와 지우기가 한 번에 일어나야 같은 코드로 두 번 바꿔 가지 못한다
    static final RedisScript<String> TAKE = new DefaultRedisScript<>(
            "local v = redis.call('GET', KEYS[1]) if v then redis.call('DEL', KEYS[1]) end return v", String.class);

    private final StringRedisTemplate stringRedisTemplate;
    private final ObjectMapper objectMapper;

    @Override
    public void save(String code, LoginGrant grant) {
        stringRedisTemplate.opsForValue().set(KEY_PREFIX + code, write(grant), TIME_TO_LIVE);
    }

    @Override
    public Optional<LoginGrant> consume(String code) {
        return Optional.ofNullable(stringRedisTemplate.execute(TAKE, List.of(KEY_PREFIX + code)))
                .map(this::read);
    }

    private String write(LoginGrant grant) {
        try {
            return objectMapper.writeValueAsString(Stored.from(grant));
        } catch (JsonProcessingException e) {
            throw new IllegalStateException(e);
        }
    }

    private LoginGrant read(String value) {
        try {
            return objectMapper.readValue(value, Stored.class).toGrant();
        } catch (JsonProcessingException e) {
            throw new IllegalStateException(e);
        }
    }

    private record Stored(Long userId, String codeChallenge, StoredProfile profile, Long linkUserId) {

        static Stored from(LoginGrant grant) {
            return new Stored(grant.userId(), grant.codeChallenge(), StoredProfile.from(grant.pendingProfile()),
                    grant.linkUserId());
        }

        LoginGrant toGrant() {
            return new LoginGrant(userId, codeChallenge, profile == null ? null : profile.toProfile(), linkUserId);
        }
    }

    private record StoredProfile(String provider, String providerId, String email, String name) {

        static StoredProfile from(SocialProfile profile) {
            return profile == null ? null
                    : new StoredProfile(profile.provider().name(), profile.providerId(), profile.email(),
                            profile.name());
        }

        SocialProfile toProfile() {
            return new SocialProfile(
                    OAuthProvider.valueOf(provider), providerId, email,
                    name);
        }
    }
}
