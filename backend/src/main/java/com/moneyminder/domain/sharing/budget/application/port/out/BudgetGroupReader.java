package com.moneyminder.domain.sharing.budget.application.port.out;

public interface BudgetGroupReader {

    BudgetGroup getAsMember(Long groupId, Long userId);

    void requireAdmin(Long groupId, Long userId);
}
