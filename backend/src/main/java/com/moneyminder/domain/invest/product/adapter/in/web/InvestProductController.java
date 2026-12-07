package com.moneyminder.domain.invest.product.adapter.in.web;

import com.moneyminder.domain.invest.product.application.port.in.InvestProductQuery;
import com.moneyminder.domain.invest.product.application.port.in.dto.response.InvestProductDetailRes;
import com.moneyminder.domain.invest.product.application.port.in.dto.response.InvestProductSummaryRes;
import com.moneyminder.global.response.DataResponse;
import java.util.List;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@Slf4j
@RequiredArgsConstructor
@RequestMapping("/api/v1/invest-products")
@RestController
public class InvestProductController {

    private final InvestProductQuery investProductQuery;

    @GetMapping
    public DataResponse<List<InvestProductSummaryRes>> getAll() {
        return DataResponse.of(investProductQuery.getAll());
    }

    @GetMapping("/{code}")
    public DataResponse<InvestProductDetailRes> getByCode(@PathVariable String code) {
        return DataResponse.of(investProductQuery.getByCode(code));
    }
}
