package com.moneyminder.domain.sharing.group.application.port.out;

import com.moneyminder.domain.sharing.group.domain.ShareGroup;
import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface ShareGroupRepository {

    ShareGroup save(ShareGroup group);

    ShareGroup getById(Long id);

    Optional<ShareGroup> findById(Long id);

    Optional<ShareGroup> findByIdForUpdate(Long id);

    ShareGroup getByIdForUpdate(Long id);

    List<ShareGroup> findAllById(Collection<Long> ids);

    void delete(ShareGroup group);
}
