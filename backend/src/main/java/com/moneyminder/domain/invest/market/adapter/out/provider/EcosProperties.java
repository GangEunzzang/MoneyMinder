package com.moneyminder.domain.invest.market.adapter.out.provider;

import lombok.Getter;
import lombok.Setter;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.stereotype.Component;

@Getter
@Setter
@Component
@ConfigurationProperties("market.ecos")
public class EcosProperties {

    private String apiKey;
    private String baseUrl = "https://ecos.bok.or.kr/api";
    private long refreshMinutes = 60;
}
