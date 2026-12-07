package com.moneyminder.domain.invest.content.adapter.out.persistence.entity;

import com.moneyminder.domain.invest.content.domain.InvestText;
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
@Table(name = "invest_text", uniqueConstraints = {
        @UniqueConstraint(name = "uk_invest_text_key", columnNames = "text_key")
})
public class InvestTextEntity extends BaseTimeEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Comment("안내 문구 고유 식별자")
    private Long id;

    @Column(nullable = false, length = 80)
    @Comment("문구 이름")
    private String textKey;

    @Column(nullable = false, length = 500)
    @Comment("문구")
    private String content;

    public InvestText toDomain() {
        return new InvestText(textKey, content);
    }
}
