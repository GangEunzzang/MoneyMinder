package com.moneyminder.domain.accountbook.adapter.out.persistence.repository;

import com.moneyminder.domain.accountbook.adapter.out.persistence.entity.AccountBookEntity;
import org.springframework.data.jpa.repository.JpaRepository;

public interface AccountBookJpaRepository extends JpaRepository<AccountBookEntity, Long>, AccountBookQueryRepository {
}
