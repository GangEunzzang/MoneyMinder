package com.moneyminder.domain.auth.adapter.out.persistence.redis.repository;

import com.moneyminder.domain.auth.adapter.out.persistence.redis.entity.RefreshTokenRedis;
import org.springframework.data.repository.CrudRepository;

public interface RefreshTokenRedisRepository extends CrudRepository<RefreshTokenRedis, String> {

}
