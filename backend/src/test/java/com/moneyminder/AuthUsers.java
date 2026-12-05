package com.moneyminder;

import com.moneyminder.domain.auth.domain.AuthUser;
import com.moneyminder.domain.user.domain.User;

public final class AuthUsers {

    private AuthUsers() {
    }

    public static AuthUser from(User user) {
        return new AuthUser(user.getId(), user.getEmail(), user.getName(), user.getUserRole().getKey());
    }
}
