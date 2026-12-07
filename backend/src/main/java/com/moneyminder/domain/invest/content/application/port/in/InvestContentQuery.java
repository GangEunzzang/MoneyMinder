package com.moneyminder.domain.invest.content.application.port.in;

import com.moneyminder.domain.invest.content.application.port.in.dto.response.InvestContentRes;
import com.moneyminder.domain.invest.content.application.port.in.dto.response.InvestContentVersionRes;

public interface InvestContentQuery {

    InvestContentRes getContent();

    InvestContentVersionRes getVersion();
}
