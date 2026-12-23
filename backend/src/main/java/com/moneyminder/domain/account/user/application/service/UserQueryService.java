package com.moneyminder.domain.account.user.application.service;

import com.moneyminder.domain.account.user.application.port.in.UserQuery;
import com.moneyminder.domain.account.user.application.port.in.dto.response.UserProfileResult;
import com.moneyminder.domain.account.user.application.port.in.dto.response.UserResult;
import com.moneyminder.domain.account.user.application.port.out.PasswordHasher;
import com.moneyminder.domain.account.user.application.port.out.UserRepository;
import com.moneyminder.domain.account.user.domain.User;
import com.moneyminder.global.exception.BaseException;
import com.moneyminder.global.exception.ResultCode;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@RequiredArgsConstructor
@Service
public class UserQueryService implements UserQuery {

    private final UserRepository userRepository;
    private final PasswordHasher passwordHasher;

    @Transactional(readOnly = true)
    @Override
    public UserResult authenticate(String email, String rawPassword) {
        User user = userRepository.findByEmail(email)
                .orElseThrow(() -> new BaseException(ResultCode.USER_NOT_FOUND));

        user.validatePassword(rawPassword, passwordHasher::matches);

        return UserResult.from(user);
    }

    @Transactional(readOnly = true)
    @Override
    public Optional<UserResult> findById(Long id) {
        return userRepository.findById(id).map(UserResult::from);
    }

    @Transactional(readOnly = true)
    @Override
    public Optional<UserResult> findByEmail(String email) {
        return userRepository.findByEmail(email).map(UserResult::from);
    }

    @Transactional(readOnly = true)
    @Override
    public UserProfileResult getProfile(Long userId) {
        return userRepository.findById(userId)
                .map(UserProfileResult::from)
                .orElseThrow(() -> new BaseException(ResultCode.USER_NOT_FOUND));
    }

    @Transactional(readOnly = true)
    @Override
    public List<UserProfileResult> findProfiles(Collection<Long> userIds) {
        return userRepository.findAllById(userIds).stream()
                .map(UserProfileResult::from)
                .toList();
    }
}
