package com.moneyminder.domain.account.auth.adapter.out.persistence.redis.repository;

import com.moneyminder.domain.account.auth.application.port.out.LinkTicketRepository;
import java.time.Duration;
import java.util.List;
import java.util.Optional;
import lombok.RequiredArgsConstructor;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Repository;

@RequiredArgsConstructor
@Repository
public class LinkTicketRepositoryImpl implements LinkTicketRepository {

    private static final String KEY_PREFIX = "LinkTicket:";
    private static final Duration TIME_TO_LIVE = Duration.ofMinutes(10);

    private final StringRedisTemplate stringRedisTemplate;

    @Override
    public void save(String ticket, Long userId) {
        stringRedisTemplate.opsForValue().set(KEY_PREFIX + ticket, String.valueOf(userId), TIME_TO_LIVE);
    }

    @Override
    public Optional<Long> consume(String ticket) {
        return Optional.ofNullable(
                        stringRedisTemplate.execute(LoginCodeRepositoryImpl.TAKE, List.of(KEY_PREFIX + ticket)))
                .map(Long::valueOf);
    }
}
