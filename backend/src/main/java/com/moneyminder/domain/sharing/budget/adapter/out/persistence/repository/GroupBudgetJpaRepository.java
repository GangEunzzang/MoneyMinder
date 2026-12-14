package com.moneyminder.domain.sharing.budget.adapter.out.persistence.repository;

import com.moneyminder.domain.sharing.budget.adapter.out.persistence.entity.GroupBudgetEntity;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface GroupBudgetJpaRepository extends JpaRepository<GroupBudgetEntity, Long> {

    Optional<GroupBudgetEntity> findByGroupIdAndBudgetYearAndBudgetMonth(Long groupId, Integer budgetYear,
            Integer budgetMonth);

    List<GroupBudgetEntity> findByGroupIdInAndBudgetYearAndBudgetMonth(Collection<Long> groupIds, Integer budgetYear,
            Integer budgetMonth);

    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query("""
            delete from GroupBudgetEntity b
            where b.groupId = :groupId and b.budgetYear = :budgetYear and b.budgetMonth = :budgetMonth
            """)
    void delete(@Param("groupId") Long groupId, @Param("budgetYear") Integer budgetYear,
            @Param("budgetMonth") Integer budgetMonth);
}
