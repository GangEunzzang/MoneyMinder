package com.moneyminder.domain.sharing.share.application.port.out;

import java.util.Optional;

public interface SharingGroupReader {

    SharingGroup getAsMember(Long groupId, Long userId);

    Optional<SharingGroup> findAsMember(Long groupId, Long userId);

    boolean isMember(Long groupId, Long userId);
}
