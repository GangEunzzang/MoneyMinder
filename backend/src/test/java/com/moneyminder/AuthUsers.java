package com.moneyminder;

import com.moneyminder.domain.account.auth.domain.AuthUser;
import com.moneyminder.domain.account.user.domain.User;

public final class AuthUsers {

    private AuthUsers() {
    }

    public static AuthUser from(User user) {
        return new AuthUser(user.getId(), user.getEmail(), user.getName(), user.getUserRole().getKey());
    }
}
