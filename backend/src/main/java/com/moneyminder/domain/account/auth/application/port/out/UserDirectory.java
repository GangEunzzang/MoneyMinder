package com.moneyminder.domain.account.auth.application.port.out;

import com.moneyminder.domain.account.auth.domain.AuthUser;
import com.moneyminder.domain.account.auth.domain.SocialLogin;
import com.moneyminder.domain.account.auth.domain.SocialProfile;
import java.util.Optional;

public interface UserDirectory {

    AuthUser authenticate(String email, String rawPassword);

    Optional<AuthUser> findById(Long id);

    /**
     * linkUserId 가 있으면 그 기기 계정에 소셜 계정을 붙인다. 없으면 가입시키거나 있는 회원을 찾는다.
     */
    SocialLogin registerSocial(SocialProfile profile, Long linkUserId);
}
