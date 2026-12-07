package com.moneyminder.domain.platform.appversion.adapter.out.persistence.entity;

import com.moneyminder.domain.platform.appversion.domain.AppVersion;
import com.moneyminder.domain.platform.appversion.domain.AppVersionPolicy;
import com.moneyminder.domain.platform.appversion.domain.type.AppPlatform;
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
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.Comment;

@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@Entity
@Table(name = "app_version_policy", uniqueConstraints = {
        @UniqueConstraint(name = "uk_app_version_policy_platform", columnNames = {"platform"})
})
public class AppVersionPolicyEntity extends BaseTimeEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Comment("앱 버전 정책 고유 식별자")
    private Long id;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 10)
    @Comment("플랫폼 (IOS, ANDROID)")
    private AppPlatform platform;

    @Column(nullable = false, length = 20)
    @Comment("최소 지원 버전. 이보다 낮으면 강제 업데이트")
    private String minSupportedVersion;

    @Column(nullable = false, length = 20)
    @Comment("최신 버전. 이보다 낮으면 업데이트 권고")
    private String latestVersion;

    @Column(length = 500)
    @Comment("스토어 주소")
    private String storeUrl;

    @Column(length = 200)
    @Comment("강제 업데이트 안내 문구. 없으면 앱 기본 문구")
    private String forceMessage;

    @Column(length = 200)
    @Comment("업데이트 권고 안내 문구. 없으면 앱 기본 문구")
    private String recommendMessage;

    @Builder
    private AppVersionPolicyEntity(Long id, AppPlatform platform, String minSupportedVersion, String latestVersion,
            String storeUrl, String forceMessage, String recommendMessage) {
        this.id = id;
        this.platform = platform;
        this.minSupportedVersion = minSupportedVersion;
        this.latestVersion = latestVersion;
        this.storeUrl = storeUrl;
        this.forceMessage = forceMessage;
        this.recommendMessage = recommendMessage;
    }

    public static AppVersionPolicyEntity from(AppVersionPolicy policy) {
        return AppVersionPolicyEntity.builder()
                .id(policy.getId())
                .platform(policy.getPlatform())
                .minSupportedVersion(policy.getMinSupportedVersion().toString())
                .latestVersion(policy.getLatestVersion().toString())
                .storeUrl(policy.getStoreUrl())
                .forceMessage(policy.getForceMessage())
                .recommendMessage(policy.getRecommendMessage())
                .build();
    }

    public AppVersionPolicy toDomain() {
        return AppVersionPolicy.builder()
                .id(id)
                .platform(platform)
                .minSupportedVersion(AppVersion.parse(minSupportedVersion))
                .latestVersion(AppVersion.parse(latestVersion))
                .storeUrl(storeUrl)
                .forceMessage(forceMessage)
                .recommendMessage(recommendMessage)
                .build();
    }
}
