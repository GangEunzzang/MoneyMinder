package com.moneyminder.domain.sharing.share.adapter.out.persistence.repository;

import com.moneyminder.domain.sharing.share.adapter.out.persistence.entity.RecordShareEntity;
import com.moneyminder.domain.sharing.share.domain.type.RecordShareState;
import jakarta.persistence.LockModeType;
import java.time.LocalDate;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface RecordShareJpaRepository extends JpaRepository<RecordShareEntity, Long> {

    Optional<RecordShareEntity> findByAccountBookId(Long accountBookId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select s from RecordShareEntity s where s.accountBookId = :accountBookId")
    Optional<RecordShareEntity> findByAccountBookIdForUpdate(@Param("accountBookId") Long accountBookId);

    boolean existsByAccountBookId(Long accountBookId);

    @Query("select s.accountBookId from RecordShareEntity s where s.accountBookId in :accountBookIds")
    List<Long> findAccountBookIdsIn(@Param("accountBookIds") Collection<Long> accountBookIds);

    @Query("""
            select s from RecordShareEntity s
            where s.groupId = :groupId and s.state = :state
              and s.transactionDate between :startDate and :endDate
            """)
    List<RecordShareEntity> findInPeriod(@Param("groupId") Long groupId, @Param("state") RecordShareState state,
            @Param("startDate") LocalDate startDate, @Param("endDate") LocalDate endDate);

    @Query("""
            select s from RecordShareEntity s
            where s.groupId in :groupIds and s.state = :state
              and s.transactionDate between :startDate and :endDate
            """)
    List<RecordShareEntity> findInPeriod(@Param("groupIds") Collection<Long> groupIds,
            @Param("state") RecordShareState state, @Param("startDate") LocalDate startDate,
            @Param("endDate") LocalDate endDate);

    List<RecordShareEntity> findByGroupIdAndUserIdAndState(Long groupId, Long userId, RecordShareState state);

    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query("delete from RecordShareEntity s where s.accountBookId = :accountBookId")
    void deleteByAccountBookId(@Param("accountBookId") Long accountBookId);

    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query("delete from RecordShareEntity s where s.groupId = :groupId and s.userId = :userId")
    void deleteByGroupIdAndUserId(@Param("groupId") Long groupId, @Param("userId") Long userId);

    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query("delete from RecordShareEntity s where s.userId = :userId")
    void deleteByUserId(@Param("userId") Long userId);
}
