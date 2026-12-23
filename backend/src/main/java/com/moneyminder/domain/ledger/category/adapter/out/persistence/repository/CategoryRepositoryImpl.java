package com.moneyminder.domain.ledger.category.adapter.out.persistence.repository;

import com.moneyminder.domain.ledger.category.adapter.out.persistence.entity.CategoryEntity;
import com.moneyminder.domain.ledger.category.application.port.out.CategoryRepository;
import com.moneyminder.domain.ledger.category.domain.Category;
import com.moneyminder.global.exception.BaseException;
import com.moneyminder.global.exception.ResultCode;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Repository;

@RequiredArgsConstructor
@Repository
public class CategoryRepositoryImpl implements CategoryRepository {

    private final CategoryJpaRepository jpaRepository;

    @Override
    public Category getById(Long id) {
        return findById(id).orElseThrow(() -> new BaseException(ResultCode.CATEGORY_NOT_FOUND));
    }

    @Override
    public List<Category> findAll() {
        return jpaRepository.findAll().stream()
                .map(CategoryEntity::toDomain)
                .toList();
    }

    @Override
    public Optional<Category> findById(Long id) {
        return jpaRepository.findById(id)
                .map(CategoryEntity::toDomain);
    }

    @Override
    public Optional<Category> findByCategoryCode(String categoryCode) {
        return jpaRepository.findByCategoryCode(categoryCode)
                .map(CategoryEntity::toDomain);
    }

    @Override
    public Category getByCategoryCode(String categoryCode) {
        return findByCategoryCode(categoryCode).orElseThrow(() -> new BaseException(ResultCode.CATEGORY_NOT_FOUND));
    }

    @Override
    public List<Category> findByCategoryCodes(Collection<String> categoryCodes) {
        if (categoryCodes.isEmpty()) {
            return List.of();
        }

        return jpaRepository.findByCategoryCodeIn(categoryCodes).stream()
                .map(CategoryEntity::toDomain)
                .toList();
    }

    @Override
    public Category save(Category category) {
        return jpaRepository.save(CategoryEntity.from(category)).toDomain();
    }

    @Override
    public boolean existsByCategoryName(String categoryName) {
        return jpaRepository.existsByCategoryName(categoryName);
    }

    @Override
    public boolean existsByCategoryCode(String categoryCode) {
        return jpaRepository.existsByCategoryCode(categoryCode);
    }

    @Override
    public List<Category> findByDefaultCategory() {
        return jpaRepository.findByIsCustom(false).stream()
                .map(CategoryEntity::toDomain)
                .toList();
    }

    @Override
    public List<Category> findByUserId(Long userId) {
        return jpaRepository.findByUserId(userId).stream()
                .map(CategoryEntity::toDomain)
                .toList();
    }

    @Override
    public void delete(Category category) {
        jpaRepository.delete(CategoryEntity.from(category));
    }

    @Override
    public void deleteAllInBatch() {
        jpaRepository.deleteAllInBatch();
    }

    @Override
    public Optional<Category> findByUserIdAndClientKey(Long userId, String clientKey) {
        return jpaRepository.findByUserIdAndClientKey(userId, clientKey).map(CategoryEntity::toDomain);
    }

    @Override
    public boolean existsDeletedByUserIdAndClientKey(Long userId, String clientKey) {
        return jpaRepository.countDeletedByUserIdAndClientKey(userId, clientKey) > 0;
    }

    @Override
    public void deleteAllByUserId(Long userId) {
        jpaRepository.deleteAllByUserId(userId);
    }
}
