package com.moneyminder.domain.savingsplan.application.service;

import com.moneyminder.domain.savingsplan.application.port.in.SavingsPlanQuery;
import com.moneyminder.domain.savingsplan.application.port.in.SavingsPlanUseCase;
import com.moneyminder.domain.savingsplan.application.port.in.dto.request.SavingsPlanServiceSaveReq;
import com.moneyminder.domain.savingsplan.application.port.in.dto.response.SavingsPlanServiceRes;
import com.moneyminder.domain.savingsplan.application.port.out.SavingsPlanRepository;
import com.moneyminder.domain.savingsplan.domain.SavingsPlan;
import java.time.Clock;
import java.time.Year;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Slf4j
@RequiredArgsConstructor
@Service
public class SavingsPlanService implements SavingsPlanUseCase, SavingsPlanQuery {

    private final SavingsPlanRepository savingsPlanRepository;
    private final Clock clock;

    @Override
    @Transactional
    public SavingsPlanServiceRes save(SavingsPlanServiceSaveReq request) {
        SavingsPlan plan = savingsPlanRepository.findByUserId(request.userId())
                .map(found -> {
                    found.replace(request.emergencyMonths(), request.emergencySaved(), request.portfolioType(),
                            request.pensionPaid(), request.pensionYear(), request.toAllocations());
                    return found;
                })
                .orElseGet(request::toDomain);

        plan.rollOverTo(currentYear());

        return SavingsPlanServiceRes.fromDomain(savingsPlanRepository.save(plan));
    }

    @Override
    @Transactional(readOnly = true)
    public SavingsPlanServiceRes getByUserId(Long userId) {
        int currentYear = currentYear();

        SavingsPlan plan = savingsPlanRepository.findByUserId(userId)
                .orElseGet(() -> SavingsPlan.defaultOf(userId, currentYear));

        plan.rollOverTo(currentYear);

        return SavingsPlanServiceRes.fromDomain(plan);
    }

    private int currentYear() {
        return Year.now(clock).getValue();
    }

    @Transactional
    @Override
    public void deleteAllByUser(Long userId) {
        savingsPlanRepository.deleteAllByUserId(userId);
    }
}
