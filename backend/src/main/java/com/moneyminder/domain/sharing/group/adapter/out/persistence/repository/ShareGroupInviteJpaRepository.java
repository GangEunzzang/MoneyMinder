package com.moneyminder.domain.sharing.group.adapter.out.persistence.repository;

import com.moneyminder.domain.sharing.group.adapter.out.persistence.entity.ShareGroupInviteEntity;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ShareGroupInviteJpaRepository extends JpaRepository<ShareGroupInviteEntity, Long> {

    Optional<ShareGroupInviteEntity> findByTokenHash(String tokenHash);
}
