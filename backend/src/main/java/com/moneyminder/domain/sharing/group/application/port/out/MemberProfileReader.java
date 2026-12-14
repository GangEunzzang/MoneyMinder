package com.moneyminder.domain.sharing.group.application.port.out;

import java.util.Collection;
import java.util.Map;

public interface MemberProfileReader {

    Map<Long, MemberProfile> findProfiles(Collection<Long> userIds);
}
