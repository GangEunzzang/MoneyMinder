package com.moneyminder.domain.invest.policy.adapter.out.investprofile;

import com.moneyminder.domain.invest.profile.application.port.in.InvestProfileQuery;
import com.moneyminder.domain.invest.policy.application.port.out.InvestProfileReader;
import com.moneyminder.domain.invest.policy.domain.ApplicantProfile;
import java.util.Optional;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

@RequiredArgsConstructor
@Component
public class InvestProfileReaderAdapter implements InvestProfileReader {

    private static final String SME_WORK_TYPE = "SME";

    private final InvestProfileQuery investProfileQuery;

    @Override
    public Optional<ApplicantProfile> findByUserId(Long userId) {
        return investProfileQuery.findByUserId(userId)
                .map(profile -> new ApplicantProfile(profile.birthYear(), profile.annualSalary(),
                        SME_WORK_TYPE.equals(profile.workType())));
    }
}
