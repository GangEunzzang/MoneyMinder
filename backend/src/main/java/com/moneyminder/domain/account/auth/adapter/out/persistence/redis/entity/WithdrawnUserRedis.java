package com.moneyminder.domain.account.auth.adapter.out.persistence.redis.entity;

import java.util.concurrent.TimeUnit;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.springframework.data.annotation.Id;
import org.springframework.data.redis.core.RedisHash;
import org.springframework.data.redis.core.TimeToLive;

@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@RedisHash("WithdrawnUser")
public class WithdrawnUserRedis {

    @Id
    private Long userId;

    @TimeToLive(unit = TimeUnit.MILLISECONDS)
    private Long timeToLive;

    public WithdrawnUserRedis(Long userId, Long timeToLive) {
        this.userId = userId;
        this.timeToLive = timeToLive;
    }
}
