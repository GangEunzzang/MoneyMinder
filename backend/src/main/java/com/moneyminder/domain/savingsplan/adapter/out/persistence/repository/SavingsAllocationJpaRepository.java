package com.moneyminder.domain.savingsplan.adapter.out.persistence.repository;

import com.moneyminder.domain.savingsplan.adapter.out.persistence.entity.SavingsAllocationEntity;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface SavingsAllocationJpaRepository extends JpaRepository<SavingsAllocationEntity, Long> {

    List<SavingsAllocationEntity> findByPlanIdOrderBySortOrderAsc(Long planId);

    // 파생 delete 는 flush 때 insert 뒤로 밀려 (plan_id, product_code) 유니크에 걸린다
    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query("delete from SavingsAllocationEntity allocation where allocation.planId = :planId")
    void deleteAllByPlanId(@Param("planId") Long planId);

    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query(value = "delete from savings_allocation where plan_id in (select id from savings_plan where user_id = :userId)",
            nativeQuery = true)
    void deleteAllByUserId(@Param("userId") Long userId);
}
