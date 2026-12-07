package com.moneyminder.domain.invest.profile.application.port.in;

import com.moneyminder.domain.invest.profile.application.port.in.dto.response.InvestProfileServiceRes;
import java.util.Optional;

public interface InvestProfileQuery {

    Optional<InvestProfileServiceRes> findByUserId(Long userId);
}
