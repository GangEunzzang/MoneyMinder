package com.moneyminder.domain.category.application.port.in;

import com.moneyminder.domain.category.application.port.in.dto.response.CategoryServiceRes;
import java.util.Collection;
import java.util.List;

public interface CategoryQuery {

    List<CategoryServiceRes> getByUserIdAndDefaultCategories(Long userId);

    CategoryServiceRes getById(Long categoryId, Long userId);

    CategoryServiceRes getCategoryByCode(String categoryCode);

    List<CategoryServiceRes> getDefaultCategories();

    List<CategoryServiceRes> getCategoriesByUserId(Long userId);

    boolean existsByCategoryCode(String categoryCode);

    List<CategoryServiceRes> findByCategoryCodes(Collection<String> categoryCodes);
}
