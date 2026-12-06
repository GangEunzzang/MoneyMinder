package com.moneyminder.domain.appversion.application.port.in.dto.response;

import com.moneyminder.domain.appversion.domain.AppVersionPolicy;
import com.moneyminder.domain.appversion.domain.type.UpdateStatus;
import lombok.Builder;

@Builder
public record AppVersionCheckRes(
        UpdateStatus status,
        String latestVersion,
        String minSupportedVersion,
        String storeUrl,
        String message
) {

    public static AppVersionCheckRes of(AppVersionPolicy policy, UpdateStatus status) {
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
