package com.moneyminder.domain.account.auth.adapter.in.oauth2.domain;

import com.moneyminder.domain.account.auth.domain.AuthUser;
import java.util.Collection;
import java.util.Collections;
import java.util.Map;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.oauth2.core.user.OAuth2User;

public class PrincipalDetails implements UserDetails, OAuth2User {

    private AuthUser user;
    private Map<String, Object> attributes;

    public PrincipalDetails(AuthUser user) {
        this.user = user;
    }

    public PrincipalDetails(AuthUser user, Map<String, Object> attributes) {
        this.user = user;
        this.attributes = attributes;
    }

    public AuthUser getUser() {
        return user;
    }

    @Override
    public String getName() {
        return user.name();
    }

    @Override
    public Map<String, Object> getAttributes() {
        return attributes;
    }

    @Override
    public Collection<? extends GrantedAuthority> getAuthorities() {
        return Collections.singleton((GrantedAuthority) () -> user.role());
    }

    @Override
    public String getPassword() {
        return null;
    }

    @Override
    public String getUsername() {
        return user.email();
    }
}
