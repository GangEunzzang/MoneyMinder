package com.moneyminder.domain.invest.profile.application.port.in;

import com.moneyminder.domain.invest.profile.application.port.in.dto.response.InvestProfileRes;
import java.util.Optional;

public interface InvestProfileQuery {

    Optional<InvestProfileRes> findByUserId(Long userId);
}
