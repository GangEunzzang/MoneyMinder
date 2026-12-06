package com.moneyminder.domain.user.application.port.out;

import com.moneyminder.domain.user.domain.User;
import com.moneyminder.domain.user.domain.type.SocialType;
import java.util.Optional;

public interface UserRepository {

    User save(User user);

    User getById(Long id);

    Optional<User> findById(Long id);

    Optional<User> findByEmail(String email);

    Optional<User> findBySocialAccount(SocialType socialType, String providerId);

    void delete(User user);

    void deleteAllInBatch();
}
