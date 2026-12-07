package com.moneyminder.domain.invest.policy.adapter.out.persistence.repository;

import com.moneyminder.domain.invest.policy.adapter.out.persistence.entity.PolicyProductEntity;
import com.moneyminder.domain.invest.policy.application.port.out.PolicyProductRepository;
import com.moneyminder.domain.invest.policy.domain.PolicyProduct;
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
