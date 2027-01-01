package com.moneyminder.domain.ledger.category.domain;

import com.moneyminder.domain.ledger.category.domain.type.CategoryType;
import com.moneyminder.domain.ledger.category.domain.type.DefaultCategory;
import com.moneyminder.global.exception.BaseException;
import com.moneyminder.global.exception.ResultCode;
import com.moneyminder.global.util.SnowflakeIdUtil;
import lombok.Builder;
import lombok.Getter;
import org.springframework.util.Assert;
import org.springframework.util.StringUtils;

@Getter
public class Category {

    public static final String CUSTOM_CATEGORY_CODE_PREFIX = "CC";
    public static final String DEFAULT_CATEGORY_CODE = "DEFAULT_CODE";
    public static final Long DEFAULT_USER_ID = 0L;
    public static final String DEFAULT_CATEGORY_NAME = "기본 카테고리";
    public static final SnowflakeIdUtil SNOWFLAKE_ID_UTIL = new SnowflakeIdUtil(1, 1);

    private final Long id;
    private final String categoryCode;
    private final Long userId;
    private final boolean isCustom;
    private final String clientKey;
    private String categoryName;
    private CategoryType categoryType;
    private String description;
    private String icon;
    private String color;

    @Builder
    private Category(Long id, String categoryName, String categoryCode, CategoryType categoryType, boolean isCustom,
            Long userId, String description, String icon, String color, String clientKey) {
        Assert.hasText(categoryName, "categoryName must not be empty");
        Assert.hasText(categoryCode, "categoryCode must not be empty");
        Assert.notNull(categoryType, "categoryType must not be empty");
        Assert.notNull(userId, "userId must not be null");
        Assert.notNull(description, "description must not be empty");

        this.id = id;
        this.categoryName = categoryName;
        this.categoryCode = categoryCode;
        this.categoryType = categoryType;
        this.isCustom = isCustom;
        this.userId = userId;
        this.description = description;
        this.icon = icon;
        this.color = color;
        this.clientKey = StringUtils.hasText(clientKey) ? clientKey : null;
    }

    public static String generateCategoryCode() {
        return CUSTOM_CATEGORY_CODE_PREFIX + SNOWFLAKE_ID_UTIL.nextId();
    }

    public static Category defaultCategory() {
        return Category.builder()
                .categoryName(DEFAULT_CATEGORY_NAME)
                .categoryType(CategoryType.ETC)
                .description("기본 카테고리입니다.")
                .categoryCode(DEFAULT_CATEGORY_CODE)
                .isCustom(false)
                .userId(DEFAULT_USER_ID)
                .build();
    }

    public static Category sharedByAll(DefaultCategory category) {
        return Category.builder()
                .categoryName(category.getCategoryName())
                .categoryType(category.getCategoryType())
                .categoryCode(category.getCategoryCode())
                .description(category.getCategoryName())
                .isCustom(false)
                .userId(DEFAULT_USER_ID)
                .build();
    }

    public static Category create(String categoryName, CategoryType categoryType, String description,
            Long userId, String icon, String color, String clientKey) {
        return Category.builder()
                .categoryName(categoryName)
                .categoryType(categoryType)
                .description(description)
                .categoryCode(generateCategoryCode())
                .isCustom(true)
                .userId(userId)
                .icon(icon)
                .color(color)
                .clientKey(clientKey)
                .build();
    }

    public void update(CategoryChange change) {
        Assert.hasText(change.categoryName(), "categoryName must not be empty");
        Assert.notNull(change.categoryType(), "categoryType must not be empty");
        Assert.notNull(change.description(), "description must not be empty");

        if (this.categoryType != change.categoryType()) {
            throw new BaseException(ResultCode.CATEGORY_TYPE_IMMUTABLE);
        }

        this.categoryName = change.categoryName();
        this.description = change.description();
        this.icon = change.icon();
        this.color = change.color();
    }

    public boolean isOwnedBy(Long userId) {
        return this.userId.equals(userId);
    }

    public void validateOwner(Long userId) {
        if (!isOwnedBy(userId)) {
            throw new BaseException(ResultCode.CATEGORY_BOOK_FORBIDDEN);
        }
    }

    /**
     * 모든 사용자가 함께 쓰는 카테고리. 특정 사용자의 것이 아니라 소유자 검사가 통하지 않는다.
     */
    public boolean isDefault() {
        return !isCustom;
    }
}
