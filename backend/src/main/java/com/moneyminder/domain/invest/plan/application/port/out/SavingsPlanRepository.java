package com.moneyminder.domain.invest.plan.application.port.out;

import com.moneyminder.domain.invest.plan.domain.SavingsPlan;
import java.util.Optional;

public interface SavingsPlanRepository {

    SavingsPlan save(SavingsPlan savingsPlan);

    Optional<SavingsPlan> findByUserId(Long userId);

    Optional<SavingsPlan> findByUserIdForUpdate(Long userId);

    void deleteAllByUserId(Long userId);
}
