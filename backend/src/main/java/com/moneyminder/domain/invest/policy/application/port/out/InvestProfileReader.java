package com.moneyminder.domain.invest.policy.application.port.out;

import com.moneyminder.domain.invest.policy.domain.ApplicantProfile;
import java.util.Optional;

public interface InvestProfileReader {

    Optional<ApplicantProfile> findByUserId(Long userId);
}
