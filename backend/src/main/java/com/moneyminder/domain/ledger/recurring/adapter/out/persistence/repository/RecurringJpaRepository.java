package com.moneyminder.domain.ledger.recurring.adapter.out.persistence.repository;

import com.moneyminder.domain.ledger.recurring.adapter.out.persistence.entity.RecurringEntity;
import java.time.LocalDateTime;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface RecurringJpaRepository extends JpaRepository<RecurringEntity, Long> {

    List<RecurringEntity> findByUserIdOrderByCycleDayAscIdAsc(Long userId);

    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query("""
            update RecurringEntity r
            set r.lastRecordedMonth = :month, r.updateTime = :now
            where r.id = :id
              and (r.lastRecordedMonth is null or r.lastRecordedMonth < :month)
            """)
    int claimMonth(@Param("id") Long id, @Param("month") String month, @Param("now") LocalDateTime now);

    // 소프트 삭제 행까지 지운다. 엔티티 삭제는 is_deleted 만 바꾼다
    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query(value = "delete from recurring where user_id = :userId", nativeQuery = true)
    void deleteAllByUserId(@Param("userId") Long userId);
}
