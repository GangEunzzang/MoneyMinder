package com.moneyminder.domain.account.auth.adapter.out.persistence.jpa.repository;

import com.moneyminder.domain.account.auth.adapter.out.persistence.jpa.entity.LoginProviderEntity;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface LoginProviderJpaRepository extends JpaRepository<LoginProviderEntity, Long> {

    List<LoginProviderEntity> findByOpenTrueOrderBySortOrder();
}
