package com.moneyminder.domain.account.user.adapter.out.persistence.repository;

import com.moneyminder.domain.account.user.adapter.out.persistence.entity.UserEntity;
import com.moneyminder.domain.account.user.application.port.out.UserRepository;
import com.moneyminder.domain.account.user.domain.User;
import com.moneyminder.domain.account.user.domain.type.SocialType;
import com.moneyminder.global.exception.BaseException;
import com.moneyminder.global.exception.ResultCode;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Repository;

@RequiredArgsConstructor
@Repository
public class UserRepositoryImpl implements UserRepository {

    private final UserJpaRepository jpaRepository;

    @Override
    public User save(User user) {
        return jpaRepository.save(UserEntity.from(user)).toDomain();
    }

    @Override
    public User getById(Long id) {
        return findById(id).orElseThrow(() -> new BaseException(ResultCode.USER_NOT_FOUND));
    }

    @Override
    public Optional<User> findById(Long id) {
        return jpaRepository.findById(id)
                .map(UserEntity::toDomain);
    }

    @Override
    public Optional<User> findByEmail(String email) {
        return jpaRepository.findByEmail(email)
                .map(UserEntity::toDomain);
    }

    @Override
    public List<User> findAllById(Collection<Long> ids) {
        return jpaRepository.findAllById(ids).stream()
                .map(UserEntity::toDomain)
                .toList();
    }

    @Override
    public Optional<User> findBySocialAccount(SocialType socialType, String providerId) {
        return jpaRepository.findBySocialTypeAndProviderId(socialType, providerId)
                .map(UserEntity::toDomain);
    }

    @Override
    public void delete(User user) {
        jpaRepository.delete(UserEntity.from(user));
    }

    @Override
    public void deleteAllInBatch() {
        jpaRepository.deleteAllInBatch();
    }
}
