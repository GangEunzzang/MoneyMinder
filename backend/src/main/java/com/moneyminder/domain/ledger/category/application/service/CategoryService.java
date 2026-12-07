package com.moneyminder.domain.ledger.category.application.service;

import com.moneyminder.domain.ledger.category.application.port.in.CategoryQuery;
import com.moneyminder.domain.ledger.category.application.port.in.CategoryUseCase;
import com.moneyminder.domain.ledger.category.application.port.in.dto.request.CategoryServiceCreateReq;
import com.moneyminder.domain.ledger.category.application.port.in.dto.request.CategoryServiceUpdateReq;
import com.moneyminder.domain.ledger.category.application.port.in.dto.response.CategoryServiceRes;
import com.moneyminder.domain.ledger.category.application.port.out.CategoryRepository;
import com.moneyminder.domain.ledger.category.domain.Category;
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

        category.validateOwner(request.userId());
        category.update(request.categoryName(), request.categoryType(), request.description(), request.icon(),
                request.color());

        categoryRepository.save(category);

        return CategoryServiceRes.fromDomain(category);
    }

    @Override
    @Transactional
    public void delete(Long categoryId, Long userId) {
        Category category = categoryRepository.findById(categoryId)
                .orElseThrow(() -> new BaseException(ResultCode.CATEGORY_NOT_FOUND));

        category.validateOwner(userId);

        categoryRepository.delete(category);
    }

    @Override
    @Transactional(readOnly = true)
    public List<CategoryServiceRes> getByUserIdAndDefaultCategories(Long userId) {
        List<CategoryServiceRes> defaultCategories = getDefaultCategories();
        List<CategoryServiceRes> userCategories = getCategoriesByUserId(userId);

        return Stream.concat(defaultCategories.stream(), userCategories.stream()).toList();
    }

    @Override
    @Transactional(readOnly = true)
    public CategoryServiceRes getById(Long categoryId, Long userId) {
        Category category = categoryRepository.getById(categoryId);

        if (!category.isDefault()) {
            category.validateOwner(userId);
        }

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
    public List<CategoryServiceRes> getCategoriesByUserId(Long userId) {
        return categoryRepository.findByUserId(userId).stream()
                .map(CategoryServiceRes::fromDomain)
                .toList();
    }

    @Override
    @Transactional(readOnly = true)
    public boolean isUsableBy(String categoryCode, Long userId) {
        return categoryRepository.findByCategoryCodes(List.of(categoryCode)).stream()
                .anyMatch(category -> category.isDefault() || category.isOwnedBy(userId));
    }

    @Override
    @Transactional(readOnly = true)
    public List<CategoryServiceRes> findByCategoryCodes(Collection<String> categoryCodes) {
        return categoryRepository.findByCategoryCodes(categoryCodes).stream()
                .map(CategoryServiceRes::fromDomain)
                .toList();
    }

    @Transactional
    @Override
    public void deleteAllByUser(Long userId) {
        categoryRepository.deleteAllByUserId(userId);
    }
}
