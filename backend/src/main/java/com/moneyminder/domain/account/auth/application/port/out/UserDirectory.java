package com.moneyminder.domain.account.auth.application.port.out;

import com.moneyminder.domain.account.auth.domain.AuthUser;
import com.moneyminder.domain.account.auth.domain.SocialLogin;
import com.moneyminder.domain.account.auth.domain.SocialProfile;
import com.moneyminder.domain.account.auth.domain.type.AccountLink;
import java.util.Optional;

public interface UserDirectory {

    AuthUser authenticate(String email, String rawPassword);

    Optional<AuthUser> findById(Long id);

    AuthUser registerSocial(SocialProfile profile);

    /** 이으면 어떻게 될지만 본다. 아무것도 바꾸지 않는다. */
    AccountLink previewLink(Long deviceUserId, SocialProfile profile);

    SocialLogin linkSocial(Long deviceUserId, SocialProfile profile);
}
