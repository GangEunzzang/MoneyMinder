package com.moneyminder.domain.invest.plan.adapter.out.persistence.repository;

import com.moneyminder.domain.invest.plan.adapter.out.persistence.entity.SavingsAllocationEntity;
import com.moneyminder.domain.invest.plan.adapter.out.persistence.entity.SavingsPlanEntity;
import com.moneyminder.domain.invest.plan.application.port.out.SavingsPlanRepository;
import com.moneyminder.domain.invest.plan.domain.SavingsAllocation;
import com.moneyminder.domain.invest.plan.domain.SavingsPlan;
import java.util.List;
import java.util.Optional;
import java.util.stream.IntStream;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Repository;

@RequiredArgsConstructor
@Repository
public class SavingsPlanRepositoryImpl implements SavingsPlanRepository {

    private final SavingsPlanJpaRepository planJpaRepository;
    private final SavingsAllocationJpaRepository allocationJpaRepository;

    @Override
    public SavingsPlan save(SavingsPlan savingsPlan) {
        SavingsPlanEntity plan = planJpaRepository.saveAndFlush(SavingsPlanEntity.from(savingsPlan));
        List<SavingsAllocation> allocations = savingsPlan.getAllocations();

        allocationJpaRepository.deleteAllByPlanId(plan.getId());
        allocationJpaRepository.saveAll(IntStream.range(0, allocations.size())
                .mapToObj(order -> SavingsAllocationEntity.of(plan.getId(), allocations.get(order), order))
                .toList());

        return plan.toDomain(allocations);
    }

    @Override
    public Optional<SavingsPlan> findByUserId(Long userId) {
        return planJpaRepository.findByUserId(userId)
                .map(plan -> plan.toDomain(allocationsOf(plan.getId())));
    }

    @Override
    public Optional<SavingsPlan> findByUserIdForUpdate(Long userId) {
        return planJpaRepository.findByUserIdForUpdate(userId)
                .map(plan -> plan.toDomain(allocationsOf(plan.getId())));
    }

    private List<SavingsAllocation> allocationsOf(Long planId) {
        return allocationJpaRepository.findByPlanIdOrderBySortOrderAsc(planId).stream()
                .map(SavingsAllocationEntity::toDomain)
                .toList();
    }

    @Override
    public void deleteAllByUserId(Long userId) {
        allocationJpaRepository.deleteAllByUserId(userId);
        planJpaRepository.deleteAllByUserId(userId);
    }
}
