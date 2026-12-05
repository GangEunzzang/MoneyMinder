package com.moneyminder.domain.category.application.service;

import com.moneyminder.domain.category.application.port.in.CategoryQuery;
import com.moneyminder.domain.category.application.port.in.CategoryUseCase;
import com.moneyminder.domain.category.application.port.in.dto.request.CategoryServiceCreateReq;
import com.moneyminder.domain.category.application.port.in.dto.request.CategoryServiceUpdateReq;
import com.moneyminder.domain.category.application.port.in.dto.response.CategoryServiceRes;
import com.moneyminder.domain.category.application.port.out.CategoryRepository;
import com.moneyminder.domain.category.domain.Category;
import com.moneyminder.global.exception.BaseException;
import com.moneyminder.global.exception.ResultCode;
import java.util.Collection;
import java.util.List;
import java.util.stream.Stream;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Slf4j
@RequiredArgsConstructor
@Service
public class CategoryService implements CategoryUseCase, CategoryQuery {

    private final CategoryRepository categoryRepository;

    @Override
    @Transactional
    public CategoryServiceRes create(CategoryServiceCreateReq request) {
        Category category = categoryRepository.save(request.toDomain());
        return CategoryServiceRes.fromDomain(category);
    }

    @Override
    @Transactional
    public CategoryServiceRes update(CategoryServiceUpdateReq request) {
        Category category = categoryRepository.getById(request.categoryId());

        category.validateOwner(request.userEmail());
        category.update(request.categoryName(), request.categoryType(), request.description());

        categoryRepository.save(category);

        return CategoryServiceRes.fromDomain(category);
    }

    @Override
    @Transactional
    public void delete(Long categoryId, String userEmail) {
        Category category = categoryRepository.findById(categoryId)
                .orElseThrow(() -> new BaseException(ResultCode.CATEGORY_NOT_FOUND));

        category.validateOwner(userEmail);

        categoryRepository.delete(category);
    }

    @Override
    @Transactional(readOnly = true)
    public List<CategoryServiceRes> getByUserEmailAndDefaultCategories(String email) {
        List<CategoryServiceRes> defaultCategories = getDefaultCategories();
        List<CategoryServiceRes> userCategories = getCategoriesByEmail(email);

        return Stream.concat(defaultCategories.stream(), userCategories.stream()).toList();
    }

    @Override
    @Transactional(readOnly = true)
    public CategoryServiceRes getById(Long categoryId) {
        Category category = categoryRepository.getById(categoryId);

        return CategoryServiceRes.fromDomain(category);
    }

    @Override
    @Transactional(readOnly = true)
    public CategoryServiceRes getCategoryByCode(String categoryCode) {
        Category category = categoryRepository.getByCategoryCode(categoryCode);

        return CategoryServiceRes.fromDomain(category);
    }

    @Override
    @Transactional(readOnly = true)
    public List<CategoryServiceRes> getDefaultCategories() {
        return categoryRepository.findByDefaultCategory().stream()
                .map(CategoryServiceRes::fromDomain)
                .toList();
    }

    @Override
    @Transactional(readOnly = true)
    public List<CategoryServiceRes> getCategoriesByEmail(String email) {
        return categoryRepository.findByUserEmail(email).stream()
                .map(CategoryServiceRes::fromDomain)
                .toList();
    }

    @Override
    @Transactional(readOnly = true)
    public boolean existsByCategoryCode(String categoryCode) {
        return categoryRepository.existsByCategoryCode(categoryCode);
    }

    @Override
    @Transactional(readOnly = true)
    public List<CategoryServiceRes> findByCategoryCodes(Collection<String> categoryCodes) {
        return categoryRepository.findByCategoryCodes(categoryCodes).stream()
                .map(CategoryServiceRes::fromDomain)
                .toList();
    }
}
