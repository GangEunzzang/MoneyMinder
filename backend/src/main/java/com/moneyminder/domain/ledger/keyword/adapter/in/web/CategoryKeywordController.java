package com.moneyminder.domain.ledger.keyword.adapter.in.web;

import com.moneyminder.domain.ledger.keyword.application.port.in.CategoryKeywordQuery;
import com.moneyminder.domain.ledger.keyword.application.port.in.dto.response.CategoryKeywordsRes;
import com.moneyminder.domain.ledger.keyword.application.port.in.dto.response.CategoryKeywordsVersionRes;
import com.moneyminder.global.response.DataResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RequiredArgsConstructor
@RequestMapping("/api/v1/category-keywords")
@RestController
public class CategoryKeywordController {

    private final CategoryKeywordQuery categoryKeywordQuery;

    @GetMapping
    public DataResponse<CategoryKeywordsRes> getKeywords() {
        return DataResponse.of(categoryKeywordQuery.getKeywords());
    }

    @GetMapping("/version")
    public DataResponse<CategoryKeywordsVersionRes> getVersion() {
        return DataResponse.of(categoryKeywordQuery.getVersion());
    }
}
