package com.moneyminder.domain.policyproduct.adapter.out.persistence.repository;

import com.moneyminder.domain.policyproduct.adapter.out.persistence.entity.PolicyProductEntity;
import com.moneyminder.domain.policyproduct.application.port.out.PolicyProductRepository;
import com.moneyminder.domain.policyproduct.domain.PolicyProduct;
import java.util.Optional;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Repository;

@RequiredArgsConstructor
@Repository
public class PolicyProductRepositoryImpl implements PolicyProductRepository {

    private final PolicyProductJpaRepository jpaRepository;

    @Override
    public Optional<PolicyProduct> findByCode(String code) {
        return jpaRepository.findByCode(code).map(PolicyProductEntity::toDomain);
    }
}
