package com.moneyminder.domain.invest.surplus.adapter.in.web;

import com.moneyminder.domain.invest.surplus.application.port.in.SurplusQuery;
import com.moneyminder.domain.invest.surplus.application.port.in.dto.response.SurplusServiceRes;
import com.moneyminder.global.annotation.CurrentUserId;
import com.moneyminder.global.response.DataResponse;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@Slf4j
@RequiredArgsConstructor
@RequestMapping("/api/v1/surpluses")
@RestController
public class SurplusController {

    private final SurplusQuery surplusQuery;

    @GetMapping
    public DataResponse<SurplusServiceRes> getRecent(@CurrentUserId Long userId,
            @RequestParam(defaultValue = "3") int months) {
        return DataResponse.of(surplusQuery.getRecent(userId, months));
    }
}
