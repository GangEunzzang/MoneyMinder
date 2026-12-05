package com.moneyminder.domain.budget.application.port.out;

import com.moneyminder.domain.budget.domain.BudgetCategory;
import java.util.Collection;
import java.util.Map;

public interface CategoryReader {

    boolean isUsableBy(String categoryCode, Long userId);

    Map<String, BudgetCategory> findByCodes(Collection<String> categoryCodes);
}
