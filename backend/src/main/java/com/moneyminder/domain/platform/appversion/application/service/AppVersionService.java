package com.moneyminder.domain.platform.appversion.application.service;

import com.moneyminder.domain.platform.appversion.application.port.in.AppVersionQuery;
import com.moneyminder.domain.platform.appversion.application.port.in.dto.response.AppVersionCheckRes;
import com.moneyminder.domain.platform.appversion.application.port.out.AppVersionPolicyRepository;
import com.moneyminder.domain.platform.appversion.domain.AppVersion;
import com.moneyminder.domain.platform.appversion.domain.type.AppPlatform;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Slf4j
@RequiredArgsConstructor
@Service
public class AppVersionService implements AppVersionQuery {

    private final AppVersionPolicyRepository appVersionPolicyRepository;

    /**
     * 정책 행이 없으면 막지 않는다. 운영 실수로 행이 빠졌을 때 모든 사용자가 잠기는 것보다 낫다.
     */
    @Override
    @Transactional(readOnly = true)
    public AppVersionCheckRes check(String platform, String version) {
        AppPlatform appPlatform = AppPlatform.fromValue(platform);
        AppVersion installed = AppVersion.parse(version);

        return appVersionPolicyRepository.findByPlatform(appPlatform)
                .map(policy -> AppVersionCheckRes.from(policy, policy.statusOf(installed)))
                .orElseGet(AppVersionCheckRes::withoutPolicy);
    }
}
