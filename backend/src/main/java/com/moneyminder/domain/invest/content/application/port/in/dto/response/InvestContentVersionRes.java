package com.moneyminder.domain.invest.content.application.port.in.dto.response;

import com.moneyminder.domain.invest.content.domain.InvestContent;
import lombok.Builder;

@Builder
public record InvestContentVersionRes(
        String version
) {

    public static InvestContentVersionRes from(InvestContent content) {
        return InvestContentVersionRes.builder()
                .version(content.version())
                .build();
    }
}
