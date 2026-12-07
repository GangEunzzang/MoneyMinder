package com.moneyminder.domain.invest.profile.application.service;

import com.moneyminder.domain.invest.profile.application.port.in.InvestProfileQuery;
import com.moneyminder.domain.invest.profile.application.port.in.InvestProfileUseCase;
import com.moneyminder.domain.invest.profile.application.port.in.dto.request.InvestProfileServiceSaveReq;
import com.moneyminder.domain.invest.profile.application.port.in.dto.response.InvestProfileServiceRes;
import com.moneyminder.domain.invest.profile.application.port.out.InvestProfileRepository;
import com.moneyminder.domain.invest.profile.domain.InvestProfile;
import java.time.Clock;
import java.time.Year;
import java.util.Optional;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Slf4j
@RequiredArgsConstructor
@Service
public class InvestProfileService implements InvestProfileUseCase, InvestProfileQuery {

    private final InvestProfileRepository investProfileRepository;
    private final Clock clock;

    @Override
    @Transactional
    public InvestProfileServiceRes save(InvestProfileServiceSaveReq request) {
        int currentYear = currentYear();

        InvestProfile profile = investProfileRepository.findByUserId(request.userId())
                .map(found -> {
                    found.update(request.birthYear(), request.annualSalary(), request.workType(),
                            request.homeless(), currentYear);
                    return found;
                })
                .orElseGet(() -> request.toDomain(currentYear));

        return InvestProfileServiceRes.fromDomain(investProfileRepository.save(profile), currentYear);
    }

    @Override
    @Transactional(readOnly = true)
    public Optional<InvestProfileServiceRes> findByUserId(Long userId) {
        int currentYear = currentYear();

        return investProfileRepository.findByUserId(userId)
                .map(profile -> InvestProfileServiceRes.fromDomain(profile, currentYear));
    }

    private int currentYear() {
        return Year.now(clock).getValue();
    }

    @Transactional
    @Override
    public void deleteAllByUser(Long userId) {
        investProfileRepository.deleteAllByUserId(userId);
    }
}
