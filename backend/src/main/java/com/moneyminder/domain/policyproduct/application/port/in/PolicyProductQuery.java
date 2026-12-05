package com.moneyminder.domain.policyproduct.application.port.in;

import com.moneyminder.domain.policyproduct.application.port.in.dto.response.PolicyEligibilityRes;

public interface PolicyProductQuery {

    PolicyEligibilityRes getEligibility(String code, Long userId);
}
