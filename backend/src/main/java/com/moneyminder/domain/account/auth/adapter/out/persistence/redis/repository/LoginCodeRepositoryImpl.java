package com.moneyminder.domain.account.auth.adapter.out.persistence.redis.repository;

import com.moneyminder.domain.account.auth.application.port.out.LoginCodeRepository;
import com.moneyminder.domain.account.auth.domain.LoginGrant;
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
    private static final String SEPARATOR = ":";
    private static final Duration TIME_TO_LIVE = Duration.ofSeconds(60);

    // 읽기와 지우기가 한 번에 일어나야 같은 코드로 두 번 바꿔 가지 못한다
    private static final RedisScript<String> TAKE = new DefaultRedisScript<>(
            "local v = redis.call('GET', KEYS[1]) if v then redis.call('DEL', KEYS[1]) end return v", String.class);

    private final StringRedisTemplate stringRedisTemplate;

    @Override
    public void save(String code, LoginGrant grant) {
        String value = grant.codeChallenge() == null
                ? String.valueOf(grant.userId())
                : grant.userId() + SEPARATOR + grant.codeChallenge();

        stringRedisTemplate.opsForValue().set(KEY_PREFIX + code, value, TIME_TO_LIVE);
    }

    @Override
    public Optional<LoginGrant> consume(String code) {
        return Optional.ofNullable(stringRedisTemplate.execute(TAKE, List.of(KEY_PREFIX + code)))
                .map(LoginCodeRepositoryImpl::grantOf);
    }

    private static LoginGrant grantOf(String value) {
        int separator = value.indexOf(SEPARATOR);

        if (separator < 0) {
            return new LoginGrant(Long.valueOf(value), null);
        }

        return new LoginGrant(Long.valueOf(value.substring(0, separator)), value.substring(separator + 1));
    }
}
