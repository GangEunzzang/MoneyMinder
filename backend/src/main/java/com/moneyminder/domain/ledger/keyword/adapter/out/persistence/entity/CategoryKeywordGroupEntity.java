package com.moneyminder.domain.ledger.keyword.adapter.out.persistence.entity;

import com.moneyminder.global.base.BaseTimeEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import java.util.Arrays;
import java.util.List;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.Comment;

@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@Entity
@Table(name = "category_keyword_group", uniqueConstraints = {
        @UniqueConstraint(name = "uk_category_keyword_group_code", columnNames = "category_code")
})
public class CategoryKeywordGroupEntity extends BaseTimeEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Comment("낱말 묶음 고유 식별자")
    private Long id;

    @Column(nullable = false, length = 30)
    @Comment("기본 카테고리 코드 (cafe, food …)")
    private String categoryCode;

    @Column(nullable = false, length = 200)
    @Comment("서버 카테고리 이름과 맞출 때 쓰는 낱말. 쉼표로 나눈다")
    private String labels;

    @Column(nullable = false)
    @Comment("정렬 순서. 같은 길이의 낱말이 겹치면 앞 묶음이 이긴다")
    private int sortOrder;

    public List<String> labelList() {
        return Arrays.stream(labels.split(",")).map(String::trim).filter(label -> !label.isEmpty()).toList();
    }
}
