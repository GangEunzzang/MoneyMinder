package com.moneyminder.domain.savingsplan.application.port.out;

import com.moneyminder.domain.savingsplan.domain.SavingsPlan;
import java.util.Optional;

public interface SavingsPlanRepository {

    SavingsPlan save(SavingsPlan savingsPlan);

    Optional<SavingsPlan> findByUserId(Long userId);

    void deleteAllByUserId(Long userId);
}
