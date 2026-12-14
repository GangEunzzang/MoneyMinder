package com.moneyminder.domain.sharing.home.application.port.out;

import java.util.List;

public interface HomeGroupReader {

    HomeGroup getAsMember(Long groupId, Long userId);

    List<MyHomeGroup> findMyGroups(Long userId);
}
