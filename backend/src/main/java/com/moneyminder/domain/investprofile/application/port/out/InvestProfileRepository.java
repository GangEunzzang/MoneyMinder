package com.moneyminder.domain.investprofile.application.port.out;

import com.moneyminder.domain.investprofile.domain.InvestProfile;
import java.util.Optional;

public interface InvestProfileRepository {

    InvestProfile save(InvestProfile investProfile);

    Optional<InvestProfile> findByUserId(Long userId);

    void deleteAllByUserId(Long userId);
}
