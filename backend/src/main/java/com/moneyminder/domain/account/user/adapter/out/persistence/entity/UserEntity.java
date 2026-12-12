package com.moneyminder.domain.account.user.adapter.out.persistence.entity;

import com.moneyminder.domain.account.user.domain.User;
import com.moneyminder.domain.account.user.domain.type.SocialType;
import com.moneyminder.domain.account.user.domain.type.UserRole;
import com.moneyminder.global.base.BaseTimeEntity;
import jakarta.persistence.*;
import lombok.AccessLevel;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.Comment;

@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@Entity
@Table(name = "users")
public class UserEntity extends BaseTimeEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Comment("사용자 고유 식별자")
    private Long id;

    @Column(unique = true)
    @Comment("사용자 이메일")
    private String email;

    @Comment("사용자 이름")
    private String name;

    @Comment("사용자 비밀번호 (해시)")
    private String password;

    @Enumerated(EnumType.STRING)
    @Comment("유저 권한")
    private UserRole userRole;

    @Enumerated(EnumType.STRING)
    @Comment("가입 소셜 종류")
    private SocialType socialType;

    @Comment("소셜 제공자가 준 계정 식별자")
    private String providerId;

    @Comment("이메일 인증 여부")
    private Boolean isEmailVerified = false;

    @Column(length = 20)
    @Comment("공유 그룹에서 보이는 이름")
    private String nickname;

    @Builder
    private UserEntity(Long id, String email, String name, String password, UserRole userRole, SocialType socialType,
                       String providerId, Boolean isEmailVerified, String nickname) {
        this.id = id;
        this.email = email;
        this.name = name;
        this.password = password;
        this.userRole = userRole == null ? UserRole.USER : userRole;
        this.socialType = socialType;
        this.providerId = providerId;
        this.isEmailVerified = isEmailVerified;
        this.nickname = nickname;
    }

    public static UserEntity from(User user) {
        return UserEntity.builder()
                .id(user.getId())
                .email(user.getEmail())
                .name(user.getName())
                .password(user.getPassword())
                .userRole(user.getUserRole())
                .socialType(user.getSocialType())
                .providerId(user.getProviderId())
                .isEmailVerified(user.isEmailVerified())
                .nickname(user.getNickname())
                .build();
    }

    public User toDomain() {
        return User.builder()
                .id(id)
                .email(email)
                .name(name)
                .password(password)
                .userRole(userRole)
                .socialType(socialType)
                .providerId(providerId)
                .isEmailVerified(isEmailVerified)
                .nickname(nickname)
                .build();
    }
}
