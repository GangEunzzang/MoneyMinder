package com.moneyminder.domain.ledger.keyword.application.port.in;

import com.moneyminder.domain.ledger.keyword.application.port.in.dto.response.CategoryKeywordsRes;
import com.moneyminder.domain.ledger.keyword.application.port.in.dto.response.CategoryKeywordsVersionRes;

public interface CategoryKeywordQuery {

    CategoryKeywordsRes getKeywords();

    CategoryKeywordsVersionRes getVersion();
}
