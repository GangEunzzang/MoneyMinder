package com.moneyminder.domain.invest.product.adapter.out.persistence.entity;

import com.moneyminder.domain.invest.product.domain.type.NoteKind;
import com.moneyminder.global.base.BaseTimeEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Index;
import jakarta.persistence.Table;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.Comment;

@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@Entity
@Table(name = "invest_product_note", indexes = {
        @Index(name = "idx_invest_product_note_code", columnList = "product_code")
})
public class InvestProductNoteEntity extends BaseTimeEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Comment("상품 안내 고유 식별자")
    private Long id;

    @Column(nullable = false, length = 40)
    @Comment("상품 코드")
    private String productCode;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 10)
    @Comment("안내 종류 (GOOD, CAUTION)")
    private NoteKind kind;

    @Column(nullable = false)
    @Comment("안내 문구")
    private String content;

    @Column(nullable = false)
    @Comment("정렬 순서")
    private int sortOrder;

    public boolean isKind(NoteKind kind) {
        return this.kind == kind;
    }
}
