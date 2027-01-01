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
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;

@Slf4j
@RequiredArgsConstructor
@Service
public class InvestProfileService implements InvestProfileUseCase, InvestProfileQuery {

    private final InvestProfileRepository investProfileRepository;
    private final Clock clock;

    // 기본 격리에서는 없는 행을 잠글 때 그 자리 전체가 잠겨, 처음 저장하는 다른 사람과 교착에 빠진다
    @Override
    @Transactional(isolation = Isolation.READ_COMMITTED)
    public InvestProfileRes save(InvestProfileServiceSaveReq request) {
        int currentYear = currentYear();

        InvestProfile profile = investProfileRepository.findByUserIdForUpdate(request.userId())
                .map(found -> {
                    found.update(request.toChange(), currentYear);
                    return found;
                })
                .orElseGet(() -> request.toDomain(currentYear));

        return InvestProfileRes.from(investProfileRepository.save(profile), currentYear);
    }

    @Override
    @Transactional(isolation = Isolation.READ_COMMITTED)
    public InvestProfileRes patch(InvestProfileServicePatchReq request) {
        int currentYear = currentYear();
        InvestProfile profile = investProfileRepository.findByUserIdForUpdate(request.userId())
                .map(found -> {
                    found.patch(request.toPatch(), currentYear);

                    return found;
                })
                .orElseGet(() -> InvestProfile.createFrom(request.userId(), request.toPatch(), currentYear));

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
