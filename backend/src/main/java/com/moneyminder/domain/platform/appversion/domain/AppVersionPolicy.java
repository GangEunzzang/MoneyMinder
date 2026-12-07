package com.moneyminder.domain.platform.appversion.domain;

import com.moneyminder.domain.platform.appversion.domain.type.AppPlatform;
import com.moneyminder.domain.platform.appversion.domain.type.UpdateStatus;
import lombok.Builder;
import lombok.Getter;
import org.springframework.util.Assert;

@Getter
public class AppVersionPolicy {

    private final Long id;
    private final AppPlatform platform;
    private final AppVersion minSupportedVersion;
    private final AppVersion latestVersion;
    private final String storeUrl;
    private final String forceMessage;
    private final String recommendMessage;

    @Builder
    private AppVersionPolicy(Long id, AppPlatform platform, AppVersion minSupportedVersion,
            AppVersion latestVersion, String storeUrl, String forceMessage, String recommendMessage) {
        Assert.notNull(platform, "platform must not be null");
        Assert.notNull(minSupportedVersion, "minSupportedVersion must not be null");
        Assert.notNull(latestVersion, "latestVersion must not be null");

        this.id = id;
        this.platform = platform;
        this.minSupportedVersion = minSupportedVersion;
        this.latestVersion = latestVersion;
        this.storeUrl = storeUrl;
        this.forceMessage = forceMessage;
        this.recommendMessage = recommendMessage;
    }

    /**
     * 최소 지원 버전을 최신 버전보다 높게 잘못 넣어도 강제가 이긴다. 못 쓰는 버전을 권고로 흘려보내지 않는다.
     */
    public UpdateStatus statusOf(AppVersion installed) {
        if (installed.isOlderThan(minSupportedVersion)) {
            return UpdateStatus.FORCE;
        }

        if (installed.isOlderThan(latestVersion)) {
            return UpdateStatus.RECOMMEND;
        }

        return UpdateStatus.OK;
    }

    public String messageFor(UpdateStatus status) {
        return switch (status) {
            case FORCE -> forceMessage;
            case RECOMMEND -> recommendMessage;
            case OK -> null;
        };
    }
}
