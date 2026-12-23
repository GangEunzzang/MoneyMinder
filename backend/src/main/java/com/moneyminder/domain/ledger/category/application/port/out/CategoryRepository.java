package com.moneyminder.domain.ledger.category.application.port.out;

import com.moneyminder.domain.ledger.category.domain.Category;
import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface CategoryRepository {

    Category getById(Long id);

    List<Category> findAll();

    Optional<Category> findById(Long id);

    Optional<Category> findByCategoryCode(String categoryCode);

    Category getByCategoryCode(String categoryCode);

    List<Category> findByCategoryCodes(Collection<String> categoryCodes);

    Category save(Category category);

    boolean existsByCategoryName(String categoryName);

    boolean existsByCategoryCode(String categoryCode);

    List<Category> findByDefaultCategory();

    List<Category> findByUserId(Long userId);

    void delete(Category category);

    void deleteAllInBatch();

    Optional<Category> findByUserIdAndClientKey(Long userId, String clientKey);

    boolean existsDeletedByUserIdAndClientKey(Long userId, String clientKey);

    void deleteAllByUserId(Long userId);
}
