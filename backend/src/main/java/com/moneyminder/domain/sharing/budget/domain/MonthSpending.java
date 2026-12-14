package com.moneyminder.domain.sharing.budget.domain;

import java.math.BigInteger;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

public class MonthSpending {

    private final List<SharedRecord> expenses;
    private final BigInteger income;

    private MonthSpending(List<SharedRecord> records) {
        this.expenses = records.stream().filter(SharedRecord::isExpense).toList();
        this.income = sum(records.stream().filter(SharedRecord::isIncome).toList());
    }

    public static MonthSpending of(List<SharedRecord> records) {
        return new MonthSpending(records);
    }

    public BigInteger spent() {
        return sum(expenses);
    }

    public BigInteger income() {
        return income;
    }

    public int expenseCount() {
        return expenses.size();
    }

    public List<CategoryUsage> categoryUsages() {
        BigInteger spent = spent();
        Map<String, List<SharedRecord>> byCategory = new LinkedHashMap<>();
        for (SharedRecord expense : expenses) {
            // 직접 만든 카테고리와 지워진 카테고리는 그 외로 모은다(CD6)
            String code = expense.defaultCategory() ? expense.categoryCode() : CategoryUsage.OTHERS_CODE;
            byCategory.computeIfAbsent(code, key -> new ArrayList<>()).add(expense);
        }

        return byCategory.entrySet().stream()
                .map(entry -> CategoryUsage.of(entry.getKey(), nameOf(entry.getKey(), entry.getValue()),
                        sum(entry.getValue()), entry.getValue().size(), spent))
                .sorted(Comparator.comparing(CategoryUsage::isOthers)
                        .thenComparing(CategoryUsage::amount, Comparator.reverseOrder())
                        .thenComparing(CategoryUsage::categoryCode))
                .toList();
    }

    private static String nameOf(String code, List<SharedRecord> records) {
        return CategoryUsage.OTHERS_CODE.equals(code) ? CategoryUsage.OTHERS_NAME : records.get(0).categoryName();
    }

    private static BigInteger sum(List<SharedRecord> records) {
        return records.stream()
                .map(SharedRecord::amount)
                .reduce(BigInteger.ZERO, BigInteger::add);
    }
}
