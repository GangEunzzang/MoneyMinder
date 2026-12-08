package com.moneyminder.domain.account.auth.adapter.out.persistence.jpa.entity;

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
@Table(name = "apple_credential", uniqueConstraints = {
        @UniqueConstraint(name = "uk_apple_credential_user", columnNames = "user_id")
})
public class AppleCredentialEntity extends BaseTimeEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Comment("Apple 자격 고유 식별자")
    private Long id;

    @Column(nullable = false)
    @Comment("사용자 고유 식별자")
    private Long userId;

    @Column(nullable = false, length = 1024)
    @Comment("Apple 이 준 리프레시 토큰. 탈퇴 때 폐기에 쓴다")
    private String refreshToken;

    public AppleCredentialEntity(Long userId, String refreshToken) {
        this.userId = userId;
        this.refreshToken = refreshToken;
    }

    public void replaceRefreshToken(String refreshToken) {
        this.refreshToken = refreshToken;
    }

    @Override
    public String toString() {
        return "AppleCredentialEntity(userId=" + userId + ")";
    }
}
