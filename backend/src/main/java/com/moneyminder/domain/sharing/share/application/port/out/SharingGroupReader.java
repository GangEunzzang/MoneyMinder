package com.moneyminder.domain.sharing.share.application.port.out;

import com.moneyminder.domain.sharing.share.domain.MyGroup;
import com.moneyminder.domain.sharing.share.domain.SharingGroup;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;

public interface SharingGroupReader {

    SharingGroup getAsMember(Long groupId, Long userId);

    Optional<SharingGroup> findAsMember(Long groupId, Long userId);

    boolean isMember(Long groupId, Long userId);

    Map<Long, Set<Long>> findMemberIdsOfMyGroups(Long userId);

    List<MyGroup> findMyGroups(Long userId);
}
