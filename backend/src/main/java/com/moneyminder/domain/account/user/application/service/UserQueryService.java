package com.moneyminder.domain.account.user.application.service;

import com.moneyminder.domain.account.user.application.port.in.UserQuery;
import com.moneyminder.domain.account.user.application.port.in.dto.response.UserProfile;
import com.moneyminder.domain.account.user.application.port.in.dto.response.UserResult;
import com.moneyminder.domain.account.user.application.port.out.PasswordHasher;
import com.moneyminder.domain.account.user.application.port.out.UserRepository;
import com.moneyminder.domain.account.user.domain.User;
import com.moneyminder.domain.account.user.domain.type.SocialType;
import com.moneyminder.global.exception.BaseException;
import com.moneyminder.global.exception.ResultCode;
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

    /**
     * 없는 식별자와 틀린 비밀값을 같은 응답으로 돌려준다. 어느 쪽이 틀렸는지 알려 주지 않는다.
     */
    @Transactional(readOnly = true)
    @Override
    public UserResult authenticateGuest(String guestId, String rawSecret) {
        User guest = userRepository.findBySocialAccount(SocialType.GUEST, guestId)
                .orElseThrow(() -> new BaseException(ResultCode.INVALID_PASSWORD));

        guest.validatePassword(rawSecret, passwordHasher::matches);

        return UserResult.from(guest);
    }

    @Transactional(readOnly = true)
    @Override
    public Optional<UserProfile> findProfile(Long id) {
        return userRepository.findById(id).map(UserProfile::from);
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
}
