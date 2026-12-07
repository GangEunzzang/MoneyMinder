package com.moneyminder.domain.investcontent.application.port.in;

import com.moneyminder.domain.investcontent.application.port.in.dto.response.InvestContentRes;
import com.moneyminder.domain.investcontent.application.port.in.dto.response.InvestContentVersionRes;

public interface InvestContentQuery {

    InvestContentRes getContent();

    InvestContentVersionRes getVersion();
}
