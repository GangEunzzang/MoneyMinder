package com.moneyminder.domain.account.auth.adapter.out.persistence.redis.repository;

import com.moneyminder.domain.account.auth.adapter.out.persistence.redis.entity.RefreshTokenRedis;
import java.util.List;
import org.springframework.data.repository.CrudRepository;

public interface RefreshTokenRedisRepository extends CrudRepository<RefreshTokenRedis, String> {

    List<RefreshTokenRedis> findByUserId(Long userId);

}
