package com.moneyminder.global.config;

import com.fasterxml.jackson.databind.cfg.CoercionAction;
import com.fasterxml.jackson.databind.cfg.CoercionInputShape;
import java.math.BigInteger;
import org.springframework.boot.autoconfigure.jackson.Jackson2ObjectMapperBuilderCustomizer;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
public class JacksonConfig {

    // 기본값은 소수를 말없이 잘라 받아, 보낸 금액과 저장한 금액이 달라진다
    @Bean
    public Jackson2ObjectMapperBuilderCustomizer rejectFractionalAmounts() {
        return builder -> builder.postConfigurer(mapper -> mapper.coercionConfigFor(BigInteger.class)
                .setCoercion(CoercionInputShape.Float, CoercionAction.Fail));
    }
}
