package com.moneyminder.domain.ledger.keyword.adapter.out.persistence.entity;

import com.moneyminder.global.base.BaseTimeEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.Comment;

@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@Entity
@Table(name = "category_keyword", uniqueConstraints = {
        @UniqueConstraint(name = "uk_category_keyword_word", columnNames = "word")
})
public class CategoryKeywordEntity extends BaseTimeEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Comment("낱말 고유 식별자")
    private Long id;

    @Column(nullable = false, length = 30)
    @Comment("묶음의 카테고리 코드 (category_keyword_group.category_code)")
    private String categoryCode;

    @Column(nullable = false, length = 60)
    @Comment("가맹점 이름에 들어 있으면 이 카테고리로 보는 낱말")
    private String word;
}
