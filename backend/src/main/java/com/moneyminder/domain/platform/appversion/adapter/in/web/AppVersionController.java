package com.moneyminder.domain.platform.appversion.adapter.in.web;

import com.moneyminder.domain.platform.appversion.application.port.in.AppVersionQuery;
import com.moneyminder.domain.platform.appversion.application.port.in.dto.response.AppVersionCheckRes;
import com.moneyminder.global.response.DataResponse;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@Slf4j
@RequiredArgsConstructor
@RequestMapping("/api/v1/app-versions")
@RestController
public class AppVersionController {

    private final AppVersionQuery appVersionQuery;

    @GetMapping("/check")
    public DataResponse<AppVersionCheckRes> check(@RequestParam(required = false) String platform,
            @RequestParam(required = false) String version) {
        return DataResponse.of(appVersionQuery.check(platform, version));
    }
}
