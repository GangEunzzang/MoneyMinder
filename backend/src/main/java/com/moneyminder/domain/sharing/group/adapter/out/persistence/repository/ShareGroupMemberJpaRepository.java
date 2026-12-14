package com.moneyminder.domain.sharing.group.adapter.out.persistence.repository;

import com.moneyminder.domain.sharing.group.adapter.out.persistence.entity.ShareGroupMemberEntity;
import com.moneyminder.domain.sharing.group.application.port.out.MyShareGroupRow;
import jakarta.persistence.LockModeType;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface ShareGroupMemberJpaRepository extends JpaRepository<ShareGroupMemberEntity, Long> {

    List<ShareGroupMemberEntity> findByGroupId(Long groupId);

    // MySQL REPEATABLE READ 에서 잠그지 않고 읽으면 트랜잭션 시작 시점 스냅샷을 봐서, 그룹을 잠근 뒤에도 막 들어온 멤버를 놓친다
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select m from ShareGroupMemberEntity m where m.groupId = :groupId")
    List<ShareGroupMemberEntity> findByGroupIdForUpdate(@Param("groupId") Long groupId);

    @Query("select m.groupId from ShareGroupMemberEntity m where m.userId = :userId order by m.groupId")
    List<Long> findGroupIdsByUserId(@Param("userId") Long userId);

    @Query("""
            select m from ShareGroupMemberEntity m
            where m.groupId in (select mine.groupId from ShareGroupMemberEntity mine where mine.userId = :userId)
            """)
    List<ShareGroupMemberEntity> findAllInGroupsOf(@Param("userId") Long userId);

    @Query("""
            select new com.moneyminder.domain.sharing.group.application.port.out.MyShareGroupRow(
                g.id, g.name,
                (select count(c) from ShareGroupMemberEntity c where c.groupId = g.id),
                m.role, m.joinedAt)
            from ShareGroupMemberEntity m
            join ShareGroupEntity g on g.id = m.groupId
            where m.userId = :userId
            order by m.joinedAt, g.id
            """)
    List<MyShareGroupRow> findMyGroups(@Param("userId") Long userId);
}
