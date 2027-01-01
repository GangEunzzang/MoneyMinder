package com.moneyminder.domain.ledger.category.application.service;

import com.moneyminder.domain.ledger.category.application.port.in.CategoryQuery;
import com.moneyminder.domain.ledger.category.application.port.in.CategoryUseCase;
import com.moneyminder.domain.ledger.category.application.port.in.dto.request.CategoryServiceCreateReq;
import com.moneyminder.domain.ledger.category.application.port.in.dto.request.CategoryServiceUpdateReq;
import com.moneyminder.domain.ledger.category.application.port.in.dto.request.CategoryServiceWithdrawReq;
import com.moneyminder.domain.ledger.category.application.port.in.dto.response.CategoryRes;
import com.moneyminder.domain.ledger.category.application.port.out.CategoryRepository;
import com.moneyminder.domain.ledger.category.domain.Category;
import com.moneyminder.domain.ledger.category.domain.type.DefaultCategory;
import com.moneyminder.global.exception.BaseException;
import com.moneyminder.global.exception.ResultCode;
import java.util.Arrays;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.stream.Stream;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

@Slf4j
@RequiredArgsConstructor
@Service
public class CategoryService implements CategoryUseCase, CategoryQuery {

    private final CategoryRepository categoryRepository;

    @Override
    @Transactional
    public CategoryRes create(CategoryServiceCreateReq request) {
        Category category = findCreated(request.userId(), request.clientKey())
                .orElseGet(() -> categoryRepository.save(request.toDomain()));

        return CategoryRes.from(category);
    }

    @Override
    @Transactional
    public CategoryRes update(CategoryServiceUpdateReq request) {
        Category category = categoryRepository.getById(request.categoryId());

        category.validateOwner(request.userId());
        category.update(request.toChange());

        categoryRepository.save(category);

        return CategoryRes.from(category);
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
    public List<CategoryRes> getByUserIdAndDefaultCategories(Long userId) {
        List<CategoryRes> defaultCategories = getDefaultCategories();
        List<CategoryRes> userCategories = getCategoriesByUserId(userId);

        return Stream.concat(defaultCategories.stream(), userCategories.stream()).toList();
    }

    @Override
    @Transactional(readOnly = true)
    public CategoryRes getById(Long categoryId, Long userId) {
        Category category = categoryRepository.getById(categoryId);

        if (!category.isDefault()) {
            category.validateOwner(userId);
        }

        return CategoryRes.from(category);
    }

    private List<CategoryRes> getDefaultCategories() {
        return categoryRepository.findByDefaultCategory().stream()
                .map(CategoryRes::from)
                .toList();
    }

    private List<CategoryRes> getCategoriesByUserId(Long userId) {
        return categoryRepository.findByUserId(userId).stream()
                .map(CategoryRes::from)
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
    public List<CategoryRes> findByCategoryCodes(Collection<String> categoryCodes) {
        return categoryRepository.findByCategoryCodes(categoryCodes).stream()
                .map(CategoryRes::from)
                .toList();
    }

    /** 답을 못 받은 기기가 같은 키로 다시 올린다. 그사이 지운 것은 되살리지 않는다. */
    private Optional<Category> findCreated(Long userId, String clientKey) {
        if (!StringUtils.hasText(clientKey)) {
            return Optional.empty();
        }

        if (categoryRepository.existsDeletedByUserIdAndClientKey(userId, clientKey)) {
            throw new BaseException(ResultCode.CLIENT_KEY_DELETED);
        }

        return categoryRepository.findByUserIdAndClientKey(userId, clientKey);
    }

    @Transactional
    @Override
    public void registerDefaults() {
        Arrays.stream(DefaultCategory.values())
                .filter(category -> !categoryRepository.existsByCategoryCode(category.getCategoryCode()))
                .map(Category::sharedByAll)
                .forEach(categoryRepository::save);
    }

    @Transactional
    @Override
    public void deleteAllByUser(CategoryServiceWithdrawReq request) {
        categoryRepository.deleteAllByUserId(request.userId());
    }
}
