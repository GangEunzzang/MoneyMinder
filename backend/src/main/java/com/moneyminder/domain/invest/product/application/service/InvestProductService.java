package com.moneyminder.domain.invest.product.application.service;

import com.moneyminder.domain.invest.product.application.port.in.InvestProductQuery;
import com.moneyminder.domain.invest.product.application.port.in.dto.response.InvestProductDetailRes;
import com.moneyminder.domain.invest.product.application.port.in.dto.response.InvestProductSummaryRes;
import com.moneyminder.domain.invest.product.application.port.out.InvestProductRepository;
import com.moneyminder.global.exception.BaseException;
import com.moneyminder.global.exception.ResultCode;
import java.util.List;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Slf4j
@RequiredArgsConstructor
@Service
public class InvestProductService implements InvestProductQuery {

    private final InvestProductRepository investProductRepository;

    @Override
    @Transactional(readOnly = true)
    public List<InvestProductSummaryRes> getAll() {
        return investProductRepository.findAllInOrder().stream()
                .map(InvestProductSummaryRes::fromDomain)
                .toList();
    }

    @Override
    @Transactional(readOnly = true)
    public InvestProductDetailRes getByCode(String code) {
        return investProductRepository.findDetailByCode(code)
                .map(InvestProductDetailRes::fromDomain)
                .orElseThrow(() -> new BaseException(ResultCode.INVEST_PRODUCT_NOT_FOUND));
    }
}
