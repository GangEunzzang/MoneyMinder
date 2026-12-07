package com.moneyminder.domain.invest.content.adapter.out.persistence.entity;

import com.moneyminder.domain.invest.content.domain.GlossaryTerm;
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
@Table(name = "invest_glossary_term", uniqueConstraints = {
        @UniqueConstraint(name = "uk_invest_glossary_term", columnNames = "term")
})
public class InvestGlossaryTermEntity extends BaseTimeEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Comment("용어 고유 식별자")
    private Long id;

    @Column(nullable = false, length = 40)
    @Comment("용어 묶음 이름")
    private String groupName;

    @Column(nullable = false)
    @Comment("묶음 정렬 순서")
    private int groupOrder;

    @Column(nullable = false, length = 60)
    @Comment("용어")
    private String term;

    @Column(nullable = false, length = 500)
    @Comment("풀이")
    private String description;

    @Column(nullable = false)
    @Comment("묶음 안 정렬 순서")
    private int sortOrder;

    public GlossaryTerm toDomain() {
        return new GlossaryTerm(groupName, term, description);
    }
}
