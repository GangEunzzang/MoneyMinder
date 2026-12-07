package com.moneyminder.domain.account.auth.domain;

import com.moneyminder.domain.account.auth.domain.type.OAuthProvider;

public record SocialProfile(
        OAuthProvider provider,
        String providerId,
        String email,
        String name
) {
}
