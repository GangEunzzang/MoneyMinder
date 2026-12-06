package com.moneyminder.domain.appversion.application.port.out;

import com.moneyminder.domain.appversion.domain.AppVersionPolicy;
import com.moneyminder.domain.appversion.domain.type.AppPlatform;
import java.util.Optional;

public interface AppVersionPolicyRepository {

    AppVersionPolicy save(AppVersionPolicy policy);

    Optional<AppVersionPolicy> findByPlatform(AppPlatform platform);
}
