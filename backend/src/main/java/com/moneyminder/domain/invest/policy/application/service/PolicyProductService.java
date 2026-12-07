package com.moneyminder.domain.invest.policy.application.service;

import com.moneyminder.domain.invest.policy.application.port.in.PolicyProductQuery;
import com.moneyminder.domain.invest.policy.application.port.in.dto.response.PolicyEligibilityRes;
import com.moneyminder.domain.invest.policy.application.port.out.InvestProfileReader;
import com.moneyminder.domain.invest.policy.application.port.out.PolicyProductRepository;
import com.moneyminder.domain.invest.policy.domain.ApplicantProfile;
import com.moneyminder.domain.invest.policy.domain.PolicyProduct;
import com.moneyminder.global.exception.BaseException;
import com.moneyminder.global.exception.ResultCode;
import java.time.Clock;
import java.time.Year;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Slf4j
@RequiredArgsConstructor
@Service
public class PolicyProductService implements PolicyProductQuery {

    private final PolicyProductRepository policyProductRepository;
    private final InvestProfileReader investProfileReader;
    private final Clock clock;

    @Override
    @Transactional(readOnly = true)
    public PolicyEligibilityRes getEligibility(String code, Long userId) {
        PolicyProduct product = policyProductRepository.findByCode(code)
                .orElseThrow(() -> new BaseException(ResultCode.POLICY_PRODUCT_NOT_FOUND));
        ApplicantProfile profile = investProfileReader.findByUserId(userId).orElse(null);

        return PolicyEligibilityRes.from(product, product.judge(profile, Year.now(clock).getValue()));
    }
}
