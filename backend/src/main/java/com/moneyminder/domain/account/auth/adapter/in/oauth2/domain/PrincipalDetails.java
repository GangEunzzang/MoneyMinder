package com.moneyminder.domain.account.auth.adapter.in.oauth2.domain;

import com.moneyminder.domain.account.auth.domain.AuthUser;
import com.moneyminder.domain.account.auth.domain.SocialProfile;
import java.util.Collection;
import java.util.Collections;
import java.util.Map;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.oauth2.core.user.OAuth2User;

public class PrincipalDetails implements UserDetails, OAuth2User {

    private static final String PENDING_ROLE = "ROLE_USER";

    private final AuthUser user;
    private final SocialProfile pendingProfile;
    private final Long linkUserId;
    private final Map<String, Object> attributes;

    public PrincipalDetails(AuthUser user, Map<String, Object> attributes) {
        this.user = user;
        this.pendingProfile = null;
        this.linkUserId = null;
        this.attributes = attributes;
    }

    private PrincipalDetails(SocialProfile pendingProfile, Long linkUserId, Map<String, Object> attributes) {
        this.user = null;
        this.pendingProfile = pendingProfile;
        this.linkUserId = linkUserId;
        this.attributes = attributes;
    }

    public static PrincipalDetails waitingForLink(SocialProfile profile, Long linkUserId,
            Map<String, Object> attributes) {
        return new PrincipalDetails(profile, linkUserId, attributes);
    }

    public AuthUser getUser() {
        return user;
    }

    public boolean waitsForLink() {
        return pendingProfile != null;
    }

    public SocialProfile getPendingProfile() {
        return pendingProfile;
    }

    public Long getLinkUserId() {
        return linkUserId;
    }

    @Override
    public String getName() {
        return waitsForLink() ? pendingProfile.providerId() : user.name();
    }

    @Override
    public Map<String, Object> getAttributes() {
        return attributes;
    }

    @Override
    public Collection<? extends GrantedAuthority> getAuthorities() {
        String role = waitsForLink() ? PENDING_ROLE : user.role();

        return Collections.singleton((GrantedAuthority) () -> role);
    }

    @Override
    public String getPassword() {
        return null;
    }

    @Override
    public String getUsername() {
        return getName();
    }
}
