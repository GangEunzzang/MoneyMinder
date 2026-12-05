package com.moneyminder.domain.category.application.port.in;

import com.moneyminder.domain.category.application.port.in.dto.response.CategoryServiceRes;
import java.util.Collection;
import java.util.List;

public interface CategoryQuery {

    List<CategoryServiceRes> getByUserEmailAndDefaultCategories(String email);

    CategoryServiceRes getById(Long categoryId);

    CategoryServiceRes getCategoryByCode(String categoryCode);

    List<CategoryServiceRes> getDefaultCategories();

    List<CategoryServiceRes> getCategoriesByEmail(String email);

    boolean existsByCategoryCode(String categoryCode);

    List<CategoryServiceRes> findByCategoryCodes(Collection<String> categoryCodes);
}
