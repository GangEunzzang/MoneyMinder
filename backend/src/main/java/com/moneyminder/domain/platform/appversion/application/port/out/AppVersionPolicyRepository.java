package com.moneyminder.domain.platform.appversion.application.port.out;

import com.moneyminder.domain.platform.appversion.domain.AppVersionPolicy;
import com.moneyminder.domain.platform.appversion.domain.type.AppPlatform;
import java.util.Optional;

public interface AppVersionPolicyRepository {

    AppVersionPolicy save(AppVersionPolicy policy);

    Optional<AppVersionPolicy> findByPlatform(AppPlatform platform);
}
