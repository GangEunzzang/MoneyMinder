package com.moneyminder.domain.policyproduct.adapter.out.persistence.repository;

import com.moneyminder.domain.policyproduct.adapter.out.persistence.entity.PolicyProductEntity;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface PolicyProductJpaRepository extends JpaRepository<PolicyProductEntity, Long> {

    Optional<PolicyProductEntity> findByCode(String code);
}
