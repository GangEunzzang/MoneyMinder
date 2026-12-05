package com.moneyminder.domain.policyproduct.adapter.in.web;

import com.moneyminder.domain.policyproduct.application.port.in.PolicyProductQuery;
import com.moneyminder.domain.policyproduct.application.port.in.dto.response.PolicyEligibilityRes;
import com.moneyminder.global.annotation.CurrentUserId;
import com.moneyminder.global.response.DataResponse;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@Slf4j
@RequiredArgsConstructor
@RequestMapping("/api/v1/policy-products")
@RestController
public class PolicyProductController {

    private final PolicyProductQuery policyProductQuery;

    @GetMapping("/{code}/eligibility")
    public DataResponse<PolicyEligibilityRes> getEligibility(@CurrentUserId Long userId,
            @PathVariable String code) {
        return DataResponse.of(policyProductQuery.getEligibility(code, userId));
    }
}
