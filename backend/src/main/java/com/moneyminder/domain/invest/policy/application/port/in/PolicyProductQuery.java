package com.moneyminder.domain.invest.policy.application.port.in;

import com.moneyminder.domain.invest.policy.application.port.in.dto.response.PolicyEligibilityRes;

public interface PolicyProductQuery {

    PolicyEligibilityRes getEligibility(String code, Long userId);
}
