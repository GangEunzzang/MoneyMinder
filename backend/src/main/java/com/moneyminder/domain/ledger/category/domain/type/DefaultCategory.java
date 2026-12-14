package com.moneyminder.domain.ledger.category.domain.type;

import lombok.Getter;
import lombok.RequiredArgsConstructor;

@Getter
@RequiredArgsConstructor
public enum DefaultCategory {

    // Income Category
    SALARY(CategoryType.INCOME, "수입", "DC001"),
    INVESTMENT(CategoryType.INCOME, "투자 수익", "DC002"),
    GIFT(CategoryType.INCOME, "선물", "DC003"),
    BONUS(CategoryType.INCOME, "보너스", "DC004"),
    OTHER_INCOME(CategoryType.INCOME, "기타", "DC005"),

    // Expense Category
    FOOD(CategoryType.EXPENSE, "식비", "DC006"),
    TRANSPORT(CategoryType.EXPENSE, "교통", "DC007"),
    HOUSING(CategoryType.EXPENSE, "주거비", "DC008"),
    TELECOM(CategoryType.EXPENSE, "통신", "DC009"),
    LIVING(CategoryType.EXPENSE, "생활", "DC010"),
    EVENTS(CategoryType.EXPENSE, "경조사비", "DC011"),
    CULTURE(CategoryType.EXPENSE, "문화", "DC012"),
    BEAUTY(CategoryType.EXPENSE, "미용", "DC013"),
    HEALTH(CategoryType.EXPENSE, "의료", "DC014"),
    LEISURE_ENTERTAINMENT(CategoryType.EXPENSE, "여가/유흥", "DC015"),
    TAX_INTEREST(CategoryType.EXPENSE, "세금/이자", "DC016"),
    OTHER_EXPENSE(CategoryType.EXPENSE, "기타", "DC017"),
    CAFE(CategoryType.EXPENSE, "카페·간식", "DC018"),
    SHOPPING(CategoryType.EXPENSE, "쇼핑", "DC019"),
    EDUCATION(CategoryType.EXPENSE, "교육", "DC020"),
    TRAVEL(CategoryType.EXPENSE, "여행", "DC021"),
    SUBSCRIPTION(CategoryType.EXPENSE, "구독", "DC022");

    private final CategoryType categoryType;
    private final String categoryName;
    private final String categoryCode;

}
