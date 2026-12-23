package com.moneyminder.domain.account.user.application.port.in;

import com.moneyminder.domain.account.user.application.port.in.dto.response.UserProfileResult;
import com.moneyminder.domain.account.user.application.port.in.dto.response.UserResult;
import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface UserQuery {

    UserResult authenticate(String email, String rawPassword);

    Optional<UserResult> findById(Long id);

    Optional<UserResult> findByEmail(String email);

    UserProfileResult getProfile(Long userId);

    List<UserProfileResult> findProfiles(Collection<Long> userIds);
}
