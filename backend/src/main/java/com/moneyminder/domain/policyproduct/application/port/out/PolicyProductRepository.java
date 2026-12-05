package com.moneyminder.domain.policyproduct.application.port.out;

import com.moneyminder.domain.policyproduct.domain.PolicyProduct;
import java.util.Optional;

public interface PolicyProductRepository {

    Optional<PolicyProduct> findByCode(String code);
}
