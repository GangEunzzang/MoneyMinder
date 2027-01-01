package com.moneyminder.domain.ledger.category.application.port.in;

import com.moneyminder.domain.ledger.category.application.port.in.dto.request.CategoryServiceCreateReq;
import com.moneyminder.domain.ledger.category.application.port.in.dto.request.CategoryServiceUpdateReq;
import com.moneyminder.domain.ledger.category.application.port.in.dto.request.CategoryServiceWithdrawReq;
import com.moneyminder.domain.ledger.category.application.port.in.dto.response.CategoryRes;

public interface CategoryUseCase {

    CategoryRes create(CategoryServiceCreateReq request);

    CategoryRes update(CategoryServiceUpdateReq request);

    void delete(Long categoryId, Long userId);

    void registerDefaults();

    void deleteAllByUser(CategoryServiceWithdrawReq request);
}
