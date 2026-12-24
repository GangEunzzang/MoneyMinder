package com.moneyminder.domain.sharing.home.application.port.out;

import com.moneyminder.domain.sharing.home.domain.HomeAsset;
import com.moneyminder.domain.sharing.home.domain.HomeCard;
import com.moneyminder.domain.sharing.home.domain.HomeExpenses;
import com.moneyminder.domain.sharing.home.domain.HomeRecord;
import java.math.BigInteger;
import java.time.YearMonth;
import java.util.List;
import java.util.Map;
import java.util.Set;

public interface HomeShareReader {

    List<HomeRecord> getMonthRecords(Long groupId, Long userId, YearMonth month);

    Map<Long, BigInteger> findMyGroupsSpent(Long userId, YearMonth month);

    List<HomeCard> findMyAutoShareCards(Long groupId, Long userId);

    List<HomeAsset> findSharedAssets(Long groupId, Set<Long> memberIds);

    HomeExpenses getMemberExpenses(Long groupId, Long userId);

    int countSharedAssets(Long groupId, Long userId);

    int countAutoShareCards(Long groupId, Long userId);
}
