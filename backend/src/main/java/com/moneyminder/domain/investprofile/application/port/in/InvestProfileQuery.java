package com.moneyminder.domain.investprofile.application.port.in;

import com.moneyminder.domain.investprofile.application.port.in.dto.response.InvestProfileServiceRes;
import java.util.Optional;

public interface InvestProfileQuery {

    Optional<InvestProfileServiceRes> findByUserId(Long userId);
}
