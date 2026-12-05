package com.moneyminder.domain.investprofile.adapter.out.persistence.repository;

import com.moneyminder.domain.investprofile.adapter.out.persistence.entity.InvestProfileEntity;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface InvestProfileJpaRepository extends JpaRepository<InvestProfileEntity, Long> {

    Optional<InvestProfileEntity> findByUserId(Long userId);
}
