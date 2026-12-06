package com.moneyminder.domain.investprofile.adapter.out.persistence.repository;

import com.moneyminder.domain.investprofile.adapter.out.persistence.entity.InvestProfileEntity;
import com.moneyminder.domain.investprofile.application.port.out.InvestProfileRepository;
import com.moneyminder.domain.investprofile.domain.InvestProfile;
import java.util.Optional;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Repository;

@RequiredArgsConstructor
@Repository
public class InvestProfileRepositoryImpl implements InvestProfileRepository {

    private final InvestProfileJpaRepository jpaRepository;

    @Override
    public InvestProfile save(InvestProfile investProfile) {
        return jpaRepository.save(InvestProfileEntity.from(investProfile)).toDomain();
    }

    @Override
    public Optional<InvestProfile> findByUserId(Long userId) {
        return jpaRepository.findByUserId(userId).map(InvestProfileEntity::toDomain);
    }

    @Override
    public void deleteAllByUserId(Long userId) {
        jpaRepository.deleteAllByUserId(userId);
    }
}
