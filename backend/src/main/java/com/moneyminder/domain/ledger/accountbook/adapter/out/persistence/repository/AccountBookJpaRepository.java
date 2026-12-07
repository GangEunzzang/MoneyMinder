package com.moneyminder.domain.ledger.accountbook.adapter.out.persistence.repository;

import com.moneyminder.domain.ledger.accountbook.adapter.out.persistence.entity.AccountBookEntity;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface AccountBookJpaRepository extends JpaRepository<AccountBookEntity, Long>, AccountBookQueryRepository {

    Optional<AccountBookEntity> findByUserIdAndCaptureKey(Long userId, String captureKey);

    @Query(value = "select count(*) from account_book where user_id = :userId and capture_key = :captureKey"
            + " and is_deleted = true", nativeQuery = true)
    long countDeletedByUserIdAndCaptureKey(@Param("userId") Long userId, @Param("captureKey") String captureKey);

    // 소프트 삭제 행까지 지운다. 엔티티 삭제는 is_deleted 만 바꾼다
    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query(value = "delete from account_book where user_id = :userId", nativeQuery = true)
    void deleteAllByUserId(@Param("userId") Long userId);
}
