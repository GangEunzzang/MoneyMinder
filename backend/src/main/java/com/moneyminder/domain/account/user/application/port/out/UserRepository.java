package com.moneyminder.domain.account.user.application.port.out;

import com.moneyminder.domain.account.user.domain.User;
import com.moneyminder.domain.account.user.domain.type.SocialType;
import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface UserRepository {

    User save(User user);

    User getById(Long id);

    Optional<User> findById(Long id);

    Optional<User> findByEmail(String email);

    List<User> findAllById(Collection<Long> ids);

    Optional<User> findBySocialAccount(SocialType socialType, String providerId);

    void delete(User user);

    void deleteAllInBatch();
}
