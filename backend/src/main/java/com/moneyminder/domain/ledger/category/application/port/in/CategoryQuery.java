package com.moneyminder.domain.ledger.category.application.port.in;

import com.moneyminder.domain.ledger.category.application.port.in.dto.response.CategoryServiceRes;
import java.util.Collection;
import java.util.List;

public interface CategoryQuery {

    List<CategoryServiceRes> getByUserIdAndDefaultCategories(Long userId);

    CategoryServiceRes getById(Long categoryId, Long userId);

    CategoryServiceRes getCategoryByCode(String categoryCode);

    List<CategoryServiceRes> getDefaultCategories();

    List<CategoryServiceRes> getCategoriesByUserId(Long userId);

    boolean isUsableBy(String categoryCode, Long userId);

    List<CategoryServiceRes> findByCategoryCodes(Collection<String> categoryCodes);
}
