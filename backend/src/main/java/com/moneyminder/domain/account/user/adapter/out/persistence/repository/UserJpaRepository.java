package com.moneyminder.domain.account.user.adapter.out.persistence.repository;

import com.moneyminder.domain.account.user.adapter.out.persistence.entity.UserEntity;
import com.moneyminder.domain.account.user.domain.type.SocialType;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface UserJpaRepository extends JpaRepository<UserEntity, Long> {

    Optional<UserEntity> findByEmail(String email);

    Optional<UserEntity> findBySocialTypeAndProviderId(SocialType socialType, String providerId);

}
