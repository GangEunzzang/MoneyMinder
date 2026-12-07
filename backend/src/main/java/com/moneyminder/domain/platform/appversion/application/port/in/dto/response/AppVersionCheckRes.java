package com.moneyminder.domain.platform.appversion.application.port.in.dto.response;

import com.moneyminder.domain.platform.appversion.domain.AppVersionPolicy;
import com.moneyminder.domain.platform.appversion.domain.type.UpdateStatus;
import lombok.Builder;

@Builder
public record AppVersionCheckRes(
        UpdateStatus status,
        String latestVersion,
        String minSupportedVersion,
        String storeUrl,
        String message
) {

    public static AppVersionCheckRes from(AppVersionPolicy policy, UpdateStatus status) {
        return AppVersionCheckRes.builder()
                .status(status)
                .latestVersion(policy.getLatestVersion().toString())
                .minSupportedVersion(policy.getMinSupportedVersion().toString())
                .storeUrl(policy.getStoreUrl())
                .message(policy.messageFor(status))
                .build();
    }

    public static AppVersionCheckRes withoutPolicy() {
        return AppVersionCheckRes.builder().status(UpdateStatus.OK).build();
    }
}
