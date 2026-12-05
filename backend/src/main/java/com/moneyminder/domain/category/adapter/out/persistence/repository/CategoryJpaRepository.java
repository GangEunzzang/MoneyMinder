package com.moneyminder.domain.category.adapter.out.persistence.repository;

import com.moneyminder.domain.category.adapter.out.persistence.entity.CategoryEntity;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface CategoryJpaRepository extends JpaRepository<CategoryEntity, Long> {

    boolean existsByCategoryName(String categoryName);

    Optional<CategoryEntity> findByCategoryCode(String categoryCode);

    boolean existsByCategoryCode(String categoryCode);

    List<CategoryEntity> findByCategoryCodeIn(Collection<String> categoryCodes);

    List<CategoryEntity> findByIsCustom(boolean isCustom);

    List<CategoryEntity> findByUserEmail(String email);
}
