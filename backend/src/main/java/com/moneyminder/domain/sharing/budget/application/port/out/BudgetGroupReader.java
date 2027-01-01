package com.moneyminder.domain.sharing.budget.application.port.out;

import com.moneyminder.domain.sharing.budget.domain.BudgetGroup;
public interface BudgetGroupReader {

    BudgetGroup getAsMember(Long groupId, Long userId);

    void requireAdmin(Long groupId, Long userId);
}
