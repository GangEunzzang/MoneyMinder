package com.moneyminder.domain.sharing.group.adapter.out.persistence.repository;

import com.moneyminder.domain.sharing.group.adapter.out.persistence.entity.ShareGroupInviteEntity;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface ShareGroupInviteJpaRepository extends JpaRepository<ShareGroupInviteEntity, Long> {

    Optional<ShareGroupInviteEntity> findByTokenHash(String tokenHash);

    @Query("select i.groupId from ShareGroupInviteEntity i where i.tokenHash = :tokenHash")
    Optional<Long> findGroupIdByTokenHash(@Param("tokenHash") String tokenHash);

    @Modifying
    @Query("update ShareGroupInviteEntity i set i.revoked = true where i.groupId = :groupId and i.revoked = false")
    void revokeAllByGroupId(@Param("groupId") Long groupId);
}
