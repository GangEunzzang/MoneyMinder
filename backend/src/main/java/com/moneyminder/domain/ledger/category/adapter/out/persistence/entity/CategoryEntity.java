package com.moneyminder.domain.ledger.category.adapter.out.persistence.entity;

import com.moneyminder.domain.ledger.category.adapter.out.persistence.converter.CategoryTypeConverter;
import com.moneyminder.domain.ledger.category.domain.Category;
import com.moneyminder.domain.ledger.category.domain.type.CategoryType;
import jakarta.persistence.*;
import lombok.AccessLevel;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.ColumnDefault;
import org.hibernate.annotations.Comment;
import org.hibernate.annotations.DynamicUpdate;
import org.hibernate.annotations.SQLDelete;
import org.hibernate.annotations.SQLRestriction;

@Getter
@SQLDelete(sql = "UPDATE category SET is_deleted = TRUE WHERE id = ?")
@SQLRestriction("is_deleted = false")
@DynamicUpdate
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@Entity
@Table(name = "category", indexes = {
        @Index(name = "idx_category_user_id", columnList = "user_id")
}, uniqueConstraints = {
        @UniqueConstraint(name = "uk_category_user_client", columnNames = {"user_id", "client_key"})
})
public class CategoryEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Comment("카테고리 고유 식별자")
    private Long id;

    @Comment("카테고리 이름")
    private String categoryName;

    @Column(unique = true, nullable = false, length = 30)
    @Comment("카테고리 코드")
    private String categoryCode;

    @Convert(converter = CategoryTypeConverter.class)
    @Comment("카테고리 유형 (수입 또는 지출)")
    private CategoryType categoryType;

    @Comment("사용자 정의 여부")
    private boolean isCustom;

    @Column(nullable = false)
    @Comment("유저 식별자")
    private Long userId;

    @Comment("카테고리 설명")
    private String description;

    @Column(length = 30)
    @Comment("아이콘 이름. 앱이 정한 이름을 그대로 담는다")
    private String icon;

    @Column(length = 30)
    @Comment("색 토큰 이름. 앱이 정한 이름을 그대로 담는다")
    private String color;

    @Column(length = 100)
    @Comment("중복 방지 키. 기기가 만든다. 지운 행에도 남아 다시 들어오는 것을 막는다")
    private String clientKey;

    @Comment("삭제 여부")
    @ColumnDefault("false")
    private Boolean isDeleted = Boolean.FALSE;

    @Builder
    private CategoryEntity(Long id, String categoryName, String categoryCode, CategoryType categoryType,
                           boolean isCustom, Long userId, String description, String icon, String color,
                           String clientKey, boolean isDeleted) {
        this.id = id;
        this.categoryName = categoryName;
        this.categoryCode = categoryCode;
        this.categoryType = categoryType;
        this.isCustom = isCustom;
        this.userId = userId;
        this.description = description;
        this.icon = icon;
        this.color = color;
        this.clientKey = clientKey;
        this.isDeleted = isDeleted;
    }

    public static CategoryEntity from(Category category) {
        return CategoryEntity.builder()
                .id(category.getId())
                .categoryName(category.getCategoryName())
                .categoryCode(category.getCategoryCode())
                .categoryType(category.getCategoryType())
                .isCustom(category.isCustom())
                .userId(category.getUserId())
                .description(category.getDescription())
                .icon(category.getIcon())
                .color(category.getColor())
                .clientKey(category.getClientKey())
                .build();
    }

    public Category toDomain() {
        return Category.builder()
                .id(id)
                .categoryName(categoryName)
                .categoryCode(categoryCode)
                .categoryType(categoryType)
                .isCustom(isCustom)
                .userId(userId)
                .description(description)
                .icon(icon)
                .color(color)
                .clientKey(clientKey)
                .build();
    }
}
