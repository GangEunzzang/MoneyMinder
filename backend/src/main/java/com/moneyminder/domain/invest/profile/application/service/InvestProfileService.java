package com.moneyminder.domain.invest.profile.application.service;

import com.moneyminder.domain.invest.profile.application.port.in.InvestProfileQuery;
import com.moneyminder.domain.invest.profile.application.port.in.InvestProfileUseCase;
import com.moneyminder.domain.invest.profile.application.port.in.dto.request.InvestProfileServicePatchReq;
import com.moneyminder.domain.invest.profile.application.port.in.dto.request.InvestProfileServiceSaveReq;
import com.moneyminder.domain.invest.profile.application.port.in.dto.request.InvestProfileServiceWithdrawReq;
import com.moneyminder.domain.invest.profile.application.port.in.dto.response.InvestProfileRes;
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
    public InvestProfileRes save(InvestProfileServiceSaveReq request) {
        int currentYear = currentYear();

        InvestProfile profile = investProfileRepository.findByUserId(request.userId())
                .map(found -> {
                    found.update(request.toChange(), currentYear);
                    return found;
                })
                .orElseGet(() -> request.toDomain(currentYear));

        return InvestProfileRes.from(investProfileRepository.save(profile), currentYear);
    }

    @Override
    @Transactional
    public InvestProfileRes patch(InvestProfileServicePatchReq request) {
        int currentYear = currentYear();
        InvestProfile profile = investProfileRepository.findByUserIdForUpdate(request.userId())
                .map(found -> {
                    found.patch(request.toPatch(), currentYear);

                    return found;
                })
                .orElseGet(() -> request.toDomain(currentYear));

        return InvestProfileRes.from(investProfileRepository.save(profile), currentYear);
    }

    @Override
    @Transactional(readOnly = true)
    public Optional<InvestProfileRes> findByUserId(Long userId) {
        int currentYear = currentYear();

        return investProfileRepository.findByUserId(userId)
                .map(profile -> InvestProfileRes.from(profile, currentYear));
    }

    private int currentYear() {
        return Year.now(clock).getValue();
    }

    @Transactional
    @Override
    public void deleteAllByUser(InvestProfileServiceWithdrawReq request) {
        investProfileRepository.deleteAllByUserId(request.userId());
    }
}
