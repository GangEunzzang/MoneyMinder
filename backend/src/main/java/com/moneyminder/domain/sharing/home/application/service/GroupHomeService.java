package com.moneyminder.domain.sharing.home.application.service;

import com.moneyminder.domain.sharing.home.application.port.in.GroupHomeQuery;
import com.moneyminder.domain.sharing.home.application.port.in.dto.request.GroupHomeServiceMonthReq;
import com.moneyminder.domain.sharing.home.application.port.in.dto.response.GroupHomeRes;
import com.moneyminder.domain.sharing.home.application.port.in.dto.response.MyShareGroupRes;
import com.moneyminder.domain.sharing.home.application.port.out.HomeAsset;
import com.moneyminder.domain.sharing.home.application.port.out.HomeBudgetReader;
import com.moneyminder.domain.sharing.home.application.port.out.HomeGroup;
import com.moneyminder.domain.sharing.home.application.port.out.HomeGroupReader;
import com.moneyminder.domain.sharing.home.application.port.out.HomeRecord;
import com.moneyminder.domain.sharing.home.application.port.out.HomeShareReader;
import com.moneyminder.domain.sharing.home.application.port.out.MyHomeGroup;
import java.math.BigInteger;
import java.time.Clock;
import java.time.YearMonth;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@RequiredArgsConstructor
@Service
public class GroupHomeService implements GroupHomeQuery {

    static final int RECENT_EXPENSES = 5;

    private static final Comparator<HomeRecord> LATEST_FIRST = Comparator
            .comparing(HomeRecord::transactionDate)
            .thenComparing(HomeRecord::accountId)
            .reversed();

    private final HomeGroupReader groupReader;
    private final HomeShareReader shareReader;
    private final HomeBudgetReader budgetReader;
    private final Clock clock;

    @Override
    @Transactional(readOnly = true)
    public GroupHomeRes getHome(GroupHomeServiceMonthReq request) {
        HomeGroup group = groupReader.getAsMember(request.groupId(), request.userId());
        List<HomeRecord> expenses = shareReader.getMonthRecords(request.groupId(), request.userId(), request.month())
                .stream()
                .filter(HomeRecord::isExpense)
                .toList();
        BigInteger spent = expenses.stream().map(HomeRecord::amount).reduce(BigInteger.ZERO, BigInteger::add);

        return GroupHomeRes.of(group, request.month(),
                budgetReader.getStatus(request.groupId(), request.month(), spent),
                expenses.stream().sorted(LATEST_FIRST).limit(RECENT_EXPENSES).toList(),
                shareReader.findMyAutoShareCards(request.groupId(), request.userId()),
                sharedAssetsOf(group));
    }

    @Override
    @Transactional(readOnly = true)
    public List<MyShareGroupRes> getMyGroups(Long userId) {
        List<MyHomeGroup> groups = groupReader.findMyGroups(userId);
        if (groups.isEmpty()) {
            return List.of();
        }

        YearMonth month = YearMonth.now(clock);
        Map<Long, BigInteger> remainings = budgetReader.findRemainings(month,
                shareReader.findMyGroupsSpent(userId, month));

        return groups.stream()
                .map(group -> MyShareGroupRes.of(group, remainings.get(group.groupId())))
                .toList();
    }

    private List<HomeAsset> sharedAssetsOf(HomeGroup group) {
        return shareReader.findSharedAssets(group.groupId(), group.memberIds()).stream()
                .sorted(Comparator.comparingInt((HomeAsset asset) -> group.seniorityOf(asset.ownerUserId()))
                        .thenComparing(HomeAsset::assetId))
                .toList();
    }
}
