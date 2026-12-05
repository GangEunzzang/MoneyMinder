package com.moneyminder.domain.savingsplan.adapter.out.persistence.repository;

import com.moneyminder.domain.savingsplan.adapter.out.persistence.entity.SavingsPlanEntity;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface SavingsPlanJpaRepository extends JpaRepository<SavingsPlanEntity, Long> {

    Optional<SavingsPlanEntity> findByUserId(Long userId);
}
