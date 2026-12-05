package com.moneyminder.domain.policyproduct.application.port.out;

import com.moneyminder.domain.policyproduct.domain.ApplicantProfile;
import java.util.Optional;

public interface InvestProfileReader {

    Optional<ApplicantProfile> findByUserId(Long userId);
}
