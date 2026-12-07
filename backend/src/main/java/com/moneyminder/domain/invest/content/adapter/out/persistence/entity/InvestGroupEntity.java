package com.moneyminder.domain.invest.content.adapter.out.persistence.entity;

import com.moneyminder.domain.invest.content.domain.InvestGroup;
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
@Table(name = "invest_group", uniqueConstraints = {
        @UniqueConstraint(name = "uk_invest_group_code", columnNames = "code")
})
public class InvestGroupEntity extends BaseTimeEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Comment("상품 묶음 고유 식별자")
    private Long id;

    @Column(nullable = false, length = 20)
    @Comment("묶음 코드")
    private String code;

    @Column(nullable = false, length = 40)
    @Comment("묶음 이름")
    private String label;

    @Column(nullable = false, length = 100)
    @Comment("묶음 한 줄 설명")
    private String hint;

    @Column(nullable = false)
    @Comment("정렬 순서")
    private int sortOrder;

    public InvestGroup toDomain() {
        return new InvestGroup(code, label, hint);
    }
}
