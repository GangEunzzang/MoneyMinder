package com.moneyminder.domain.invest.profile.application.port.out;

import com.moneyminder.domain.invest.profile.domain.InvestProfile;
import java.util.Optional;

public interface InvestProfileRepository {

    InvestProfile save(InvestProfile investProfile);

    Optional<InvestProfile> findByUserId(Long userId);

    Optional<InvestProfile> findByUserIdForUpdate(Long userId);

    void deleteAllByUserId(Long userId);
}
