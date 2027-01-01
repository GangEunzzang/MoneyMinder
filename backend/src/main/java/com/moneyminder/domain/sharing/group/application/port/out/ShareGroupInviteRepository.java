package com.moneyminder.domain.sharing.group.application.port.out;

import com.moneyminder.domain.sharing.group.domain.InviteToken;
import com.moneyminder.domain.sharing.group.domain.ShareGroupInvite;

public interface ShareGroupInviteRepository {

    ShareGroupInvite save(ShareGroupInvite invite);

    ShareGroupInvite getById(Long id);

    ShareGroupInvite getByToken(InviteToken token);

    Long getGroupIdByToken(InviteToken token);

    void revokeAllOf(Long groupId);
}
