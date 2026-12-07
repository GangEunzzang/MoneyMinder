package com.moneyminder.domain.invest.content.adapter.in.web;

import com.moneyminder.domain.invest.content.application.port.in.InvestContentQuery;
import com.moneyminder.domain.invest.content.application.port.in.dto.response.InvestContentRes;
import com.moneyminder.domain.invest.content.application.port.in.dto.response.InvestContentVersionRes;
import com.moneyminder.global.response.DataResponse;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@Slf4j
@RequiredArgsConstructor
@RequestMapping("/api/v1/invest-contents")
@RestController
public class InvestContentController {

    private final InvestContentQuery investContentQuery;

    @GetMapping
    public DataResponse<InvestContentRes> getContent() {
        return DataResponse.of(investContentQuery.getContent());
    }

    @GetMapping("/version")
    public DataResponse<InvestContentVersionRes> getVersion() {
        return DataResponse.of(investContentQuery.getVersion());
    }
}
