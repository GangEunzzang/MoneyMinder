package com.moneyminder.domain.platform.appversion.application.port.in;

import com.moneyminder.domain.platform.appversion.application.port.in.dto.response.AppVersionCheckRes;

public interface AppVersionQuery {

    AppVersionCheckRes check(String platform, String version);
}
