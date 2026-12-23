package com.moneyminder.domain.invest.plan.application.service;

import com.moneyminder.domain.invest.plan.application.port.in.SavingsPlanQuery;
import com.moneyminder.domain.invest.plan.application.port.in.SavingsPlanUseCase;
import com.moneyminder.domain.invest.plan.application.port.in.dto.request.SavingsPlanServicePatchReq;
import com.moneyminder.domain.invest.plan.application.port.in.dto.request.SavingsPlanServiceSaveReq;
import com.moneyminder.domain.invest.plan.application.port.in.dto.request.SavingsPlanServiceWithdrawReq;
import com.moneyminder.domain.invest.plan.application.port.in.dto.response.SavingsPlanRes;
import com.moneyminder.domain.invest.plan.application.port.out.ProductCatalog;
import com.moneyminder.domain.invest.plan.application.port.out.SavingsPlanRepository;
import com.moneyminder.domain.invest.plan.domain.SavingsAllocation;
import com.moneyminder.domain.invest.plan.domain.SavingsPlan;
import com.moneyminder.global.exception.BaseException;
import com.moneyminder.global.exception.ResultCode;
import java.time.Clock;
import java.time.Year;
import java.util.List;
import java.util.Set;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;

@Slf4j
@RequiredArgsConstructor
@Service
public class SavingsPlanService implements SavingsPlanUseCase, SavingsPlanQuery {

    private final SavingsPlanRepository savingsPlanRepository;
    private final ProductCatalog productCatalog;
    private final Clock clock;

    @Override
    @Transactional
    public SavingsPlanRes save(SavingsPlanServiceSaveReq request) {
        SavingsPlan plan = savingsPlanRepository.findByUserId(request.userId())
                .map(found -> {
                    found.replace(request.toChange());
                    return found;
                })
                .orElseGet(request::toDomain);

        validateProducts(plan.getAllocations());
        plan.rollOverTo(currentYear());

        return SavingsPlanRes.from(savingsPlanRepository.save(plan));
    }

    @Override
    // 기본 격리에서는 없는 행을 잠글 때 그 자리 전체가 잠겨, 처음 저장하는 다른 사람과 교착에 빠진다
    @Transactional(isolation = Isolation.READ_COMMITTED)
    public SavingsPlanRes patch(SavingsPlanServicePatchReq request) {
        int currentYear = currentYear();
        SavingsPlan plan = savingsPlanRepository.findByUserIdForUpdate(request.userId())
                .orElseGet(() -> SavingsPlan.defaultOf(request.userId(), currentYear));

        plan.rollOverTo(currentYear);
        plan.patch(request.toPatch());
        if (request.allocations() != null) {
            validateProducts(plan.getAllocations());
        }

        return SavingsPlanRes.from(savingsPlanRepository.save(plan));
    }

    @Override
    @Transactional(readOnly = true)
    public SavingsPlanRes getByUserId(Long userId) {
        int currentYear = currentYear();

        SavingsPlan plan = savingsPlanRepository.findByUserId(userId)
                .orElseGet(() -> SavingsPlan.defaultOf(userId, currentYear));

        plan.rollOverTo(currentYear);

        return SavingsPlanRes.from(plan);
    }

    private void validateProducts(List<SavingsAllocation> allocations) {
        Set<String> codes = productCatalog.codes();

        boolean hasUnknown = allocations.stream()
                .anyMatch(allocation -> !allocation.isBasic() && !codes.contains(allocation.productCode()));

        if (hasUnknown) {
            throw new BaseException(ResultCode.SAVINGS_PLAN_UNKNOWN_PRODUCT);
        }
    }

    private int currentYear() {
        return Year.now(clock).getValue();
    }

    @Transactional
    @Override
    public void deleteAllByUser(SavingsPlanServiceWithdrawReq request) {
        savingsPlanRepository.deleteAllByUserId(request.userId());
    }
}
