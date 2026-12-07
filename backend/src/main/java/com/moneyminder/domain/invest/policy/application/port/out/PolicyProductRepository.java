package com.moneyminder.domain.invest.policy.application.port.out;

import com.moneyminder.domain.invest.policy.domain.PolicyProduct;
import java.util.Optional;

public interface PolicyProductRepository {

    Optional<PolicyProduct> findByCode(String code);
}
