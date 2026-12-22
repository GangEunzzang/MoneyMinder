package com.moneyminder.domain.account.auth.adapter.out.persistence.jpa.entity;

import com.moneyminder.domain.account.auth.domain.type.OAuthProvider;
import com.moneyminder.global.base.BaseTimeEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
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
@Table(name = "login_provider", uniqueConstraints = {
        @UniqueConstraint(name = "uk_login_provider_provider", columnNames = "provider")
})
public class LoginProviderEntity extends BaseTimeEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Comment("로그인 제공자 고유 식별자")
    private Long id;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    @Comment("제공자 (KAKAO, NAVER, GOOGLE)")
    private OAuthProvider provider;

    @Column(name = "is_open", nullable = false)
    @Comment("로그인 화면에 보일지")
    private boolean open;

    @Column(nullable = false)
    @Comment("보이는 순서")
    private int sortOrder;

    public LoginProviderEntity(OAuthProvider provider, boolean open, int sortOrder) {
        this.provider = provider;
        this.open = open;
        this.sortOrder = sortOrder;
    }
}
