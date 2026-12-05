package com.moneyminder.domain.investproduct.application.port.in;

import com.moneyminder.domain.investproduct.application.port.in.dto.response.InvestProductDetailRes;
import com.moneyminder.domain.investproduct.application.port.in.dto.response.InvestProductSummaryRes;
import java.util.List;

public interface InvestProductQuery {

    List<InvestProductSummaryRes> getAll();

    InvestProductDetailRes getByCode(String code);
}
