package com.moneyminder.domain.sharing.home.application.port.out;

import com.moneyminder.domain.sharing.home.domain.HomeGroup;
import com.moneyminder.domain.sharing.home.domain.MyHomeGroup;
import java.util.List;
import java.util.Optional;

public interface HomeGroupReader {

    HomeGroup getAsMember(Long groupId, Long userId);

    void requireAdmin(Long groupId, Long userId);

    Optional<String> findNextAdminName(Long groupId, Long leaverId);

    List<MyHomeGroup> findMyGroups(Long userId);
}
