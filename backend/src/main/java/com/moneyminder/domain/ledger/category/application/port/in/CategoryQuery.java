package com.moneyminder.domain.ledger.category.application.port.in;

import com.moneyminder.domain.ledger.category.application.port.in.dto.response.CategoryRes;
import java.util.Collection;
import java.util.List;

public interface CategoryQuery {

    List<CategoryRes> getByUserIdAndDefaultCategories(Long userId);

    CategoryRes getById(Long categoryId, Long userId);

    CategoryRes getCategoryByCode(String categoryCode);

    List<CategoryRes> getDefaultCategories();

    List<CategoryRes> getCategoriesByUserId(Long userId);

    boolean isUsableBy(String categoryCode, Long userId);

    List<CategoryRes> findByCategoryCodes(Collection<String> categoryCodes);
}
