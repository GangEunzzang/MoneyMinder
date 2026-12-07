package com.moneyminder.domain.ledger.category.application.port.in;

import com.moneyminder.domain.ledger.category.application.port.in.dto.request.CategoryServiceCreateReq;
import com.moneyminder.domain.ledger.category.application.port.in.dto.request.CategoryServiceUpdateReq;
import com.moneyminder.domain.ledger.category.application.port.in.dto.response.CategoryServiceRes;

public interface CategoryUseCase {

    CategoryServiceRes create(CategoryServiceCreateReq request);

    CategoryServiceRes update(CategoryServiceUpdateReq request);

    void delete(Long categoryId, Long userId);

    void deleteAllByUser(Long userId);
}
