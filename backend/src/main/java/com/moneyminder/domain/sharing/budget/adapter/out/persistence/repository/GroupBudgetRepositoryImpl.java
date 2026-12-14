package com.moneyminder.domain.sharing.budget.adapter.out.persistence.repository;

import com.moneyminder.domain.sharing.budget.adapter.out.persistence.entity.GroupBudgetEntity;
import com.moneyminder.domain.sharing.budget.application.port.out.GroupBudgetRepository;
import com.moneyminder.domain.sharing.budget.domain.GroupBudget;
import java.time.YearMonth;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Repository;

@RequiredArgsConstructor
@Repository
public class GroupBudgetRepositoryImpl implements GroupBudgetRepository {

    private final GroupBudgetJpaRepository jpaRepository;

    @Override
    public GroupBudget save(GroupBudget budget) {
        if (budget.getId() == null) {
            return jpaRepository.save(GroupBudgetEntity.from(budget)).toDomain();
        }

        GroupBudgetEntity entity = jpaRepository.getReferenceById(budget.getId());
        entity.update(budget);

        return entity.toDomain();
    }

    @Override
    public Optional<GroupBudget> find(Long groupId, YearMonth month) {
        return jpaRepository.findByGroupIdAndBudgetYearAndBudgetMonth(groupId, month.getYear(), month.getMonthValue())
                .map(GroupBudgetEntity::toDomain);
    }

    @Override
    public List<GroupBudget> findAll(Collection<Long> groupIds, YearMonth month) {
        if (groupIds.isEmpty()) {
            return List.of();
        }

        return jpaRepository.findByGroupIdInAndBudgetYearAndBudgetMonth(groupIds, month.getYear(),
                        month.getMonthValue()).stream()
                .map(GroupBudgetEntity::toDomain)
                .toList();
    }

    @Override
    public void delete(Long groupId, YearMonth month) {
        jpaRepository.delete(groupId, month.getYear(), month.getMonthValue());
    }
}
