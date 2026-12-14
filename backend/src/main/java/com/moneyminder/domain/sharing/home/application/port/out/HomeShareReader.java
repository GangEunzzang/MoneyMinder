package com.moneyminder.domain.sharing.home.application.port.out;

import java.math.BigInteger;
import java.time.YearMonth;
import java.util.List;
import java.util.Map;

public interface HomeShareReader {

    List<HomeRecord> getMonthRecords(Long groupId, Long userId, YearMonth month);

    Map<Long, BigInteger> findMyGroupsSpent(Long userId, YearMonth month);

    List<HomeCard> findMyAutoShareCards(Long groupId, Long userId);
}
