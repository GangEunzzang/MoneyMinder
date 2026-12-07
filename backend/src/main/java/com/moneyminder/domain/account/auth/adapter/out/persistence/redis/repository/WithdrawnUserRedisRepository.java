package com.moneyminder.domain.account.auth.adapter.out.persistence.redis.repository;

import com.moneyminder.domain.account.auth.adapter.out.persistence.redis.entity.WithdrawnUserRedis;
import org.springframework.data.repository.CrudRepository;

public interface WithdrawnUserRedisRepository extends CrudRepository<WithdrawnUserRedis, Long> {
}
