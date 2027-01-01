package com.moneyminder.domain.sharing.group.application.port.out;

import com.moneyminder.domain.sharing.group.domain.MemberProfile;
import java.util.Collection;
import java.util.Map;

public interface MemberProfileReader {

    Map<Long, MemberProfile> findProfiles(Collection<Long> userIds);
}
