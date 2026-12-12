package com.moneyminder.domain.sharing.group.application.port.out;

import java.util.Collection;
import java.util.Map;

public interface MemberNicknameReader {

    Map<Long, String> findNicknames(Collection<Long> userIds);
}
