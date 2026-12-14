package com.moneyminder.domain.sharing.budget.application.port.out;

import com.moneyminder.domain.sharing.budget.domain.GroupBudget;
import java.time.YearMonth;
import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface GroupBudgetRepository {

    GroupBudget save(GroupBudget budget);

    Optional<GroupBudget> find(Long groupId, YearMonth month);

    List<GroupBudget> findAll(Collection<Long> groupIds, YearMonth month);

    void delete(Long groupId, YearMonth month);
}
