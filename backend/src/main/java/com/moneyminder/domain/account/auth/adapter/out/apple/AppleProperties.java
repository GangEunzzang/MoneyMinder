package com.moneyminder.domain.account.auth.adapter.out.apple;

import java.time.Duration;
import lombok.Getter;
import lombok.Setter;
import org.apache.commons.lang3.StringUtils;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.stereotype.Component;

@Getter
@Setter
@Component
@ConfigurationProperties("auth.apple")
public class AppleProperties {

    public static final String ISSUER = "https://appleid.apple.com";

    private String bundleId = "com.gangeunzzang.moneyminder";
    private String baseUrl = ISSUER;
    private String teamId;
    private String keyId;
    private String privateKey;
    private Duration keysRefetchInterval = Duration.ofMinutes(1);

    /**
     * 셋 중 하나라도 없으면 토큰 교환 · 폐기를 건너뛴다. 로그인은 신원 토큰만으로 된다.
     */
    public boolean canCallTokenApi() {
        return StringUtils.isNoneBlank(teamId, keyId, privateKey);
    }
}
