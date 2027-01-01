package com.moneyminder.domain.account.auth.adapter.in.oauth2;

import com.moneyminder.domain.account.auth.domain.SocialLogin;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.oauth2.core.user.OAuth2User;

public record PrincipalDetails(
        SocialLogin login,
        Map<String, Object> attributes
) implements OAuth2User {

    @Override
    public String getName() {
        return login.user().name();
    }

    @Override
    public Map<String, Object> getAttributes() {
        return attributes;
    }

    @Override
    public Collection<? extends GrantedAuthority> getAuthorities() {
        return List.of(new SimpleGrantedAuthority(login.user().role()));
    }
}
