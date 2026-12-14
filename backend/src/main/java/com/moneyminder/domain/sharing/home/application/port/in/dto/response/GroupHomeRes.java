package com.moneyminder.domain.sharing.home.application.port.in.dto.response;

import com.moneyminder.domain.sharing.home.application.port.out.HomeAsset;
import com.moneyminder.domain.sharing.home.application.port.out.HomeBudget;
import com.moneyminder.domain.sharing.home.application.port.out.HomeCard;
import com.moneyminder.domain.sharing.home.application.port.out.HomeGroup;
import com.moneyminder.domain.sharing.home.application.port.out.HomeRecord;
import java.time.YearMonth;
import java.util.List;
import lombok.Builder;

@Builder
public record GroupHomeRes(
        Long groupId,
        String name,
        String myRole,
        int memberCount,
        List<GroupMemberRes> members,
        int year,
        int month,
        HomeBudgetRes budget,
        List<GroupRecordRes> recentExpenses,
        List<GroupCardRes> autoShareCards,
        List<GroupAssetRes> sharedAssets
) {

    public static GroupHomeRes of(HomeGroup group, YearMonth month, HomeBudget budget, List<HomeRecord> recentExpenses,
            List<HomeCard> cards, List<HomeAsset> assets) {
        return GroupHomeRes.builder()
                .groupId(group.groupId())
                .name(group.name())
                .myRole(group.myRole())
                .memberCount(group.members().size())
                .members(group.members().stream().map(GroupMemberRes::from).toList())
                .year(month.getYear())
                .month(month.getMonthValue())
                .budget(HomeBudgetRes.from(budget))
                .recentExpenses(recentExpenses.stream().map(GroupRecordRes::from).toList())
                .autoShareCards(cards.stream().map(GroupCardRes::from).toList())
                .sharedAssets(assets.stream().map(asset -> GroupAssetRes.of(asset, group)).toList())
                .build();
    }
}
