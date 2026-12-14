package com.moneyminder.domain.sharing.home.adapter.out.share;

import com.moneyminder.domain.sharing.home.application.port.out.HomeCard;
import com.moneyminder.domain.sharing.home.application.port.out.HomeRecord;
import com.moneyminder.domain.sharing.home.application.port.out.HomeShareReader;
import com.moneyminder.domain.sharing.share.application.port.in.AutoShareRuleQuery;
import com.moneyminder.domain.sharing.share.application.port.in.RecordShareQuery;
import com.moneyminder.domain.sharing.share.application.port.in.dto.request.AutoShareRuleServiceGroupReq;
import com.moneyminder.domain.sharing.share.application.port.in.dto.request.RecordShareServiceGroupMonthReq;
import com.moneyminder.domain.sharing.share.application.port.in.dto.request.RecordShareServiceMyMonthReq;
import com.moneyminder.domain.sharing.share.application.port.in.dto.response.GroupSpentRes;
import com.moneyminder.domain.sharing.share.application.port.in.dto.response.SharedRecordRes;
import java.math.BigInteger;
import java.time.YearMonth;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

@RequiredArgsConstructor
@Component
public class HomeShareReaderAdapter implements HomeShareReader {

    private final RecordShareQuery recordShareQuery;
    private final AutoShareRuleQuery autoShareRuleQuery;

    @Override
    public List<HomeRecord> getMonthRecords(Long groupId, Long userId, YearMonth month) {
        return recordShareQuery.getGroupRecords(RecordShareServiceGroupMonthReq.builder()
                        .groupId(groupId)
                        .userId(userId)
                        .month(month)
                        .build()).stream()
                .map(HomeShareReaderAdapter::toHomeRecord)
                .toList();
    }

    @Override
    public Map<Long, BigInteger> findMyGroupsSpent(Long userId, YearMonth month) {
        return recordShareQuery.getMyGroupsSpent(RecordShareServiceMyMonthReq.builder()
                        .userId(userId)
                        .month(month)
                        .build()).stream()
                .collect(Collectors.toMap(GroupSpentRes::groupId, GroupSpentRes::spent));
    }

    @Override
    public List<HomeCard> findMyAutoShareCards(Long groupId, Long userId) {
        return autoShareRuleQuery.getMyCards(AutoShareRuleServiceGroupReq.builder()
                        .groupId(groupId)
                        .userId(userId)
                        .build()).stream()
                .map(card -> new HomeCard(card.paymentMethodId(), card.name(), card.kind(), card.color()))
                .toList();
    }

    private static HomeRecord toHomeRecord(SharedRecordRes record) {
        return HomeRecord.builder()
                .accountId(record.accountId())
                .amount(record.amount())
                .transactionDate(record.transactionDate())
                .categoryCode(record.categoryCode())
                .categoryName(record.categoryName())
                .categoryType(record.categoryType())
                .merchant(record.merchant())
                .sharerUserId(record.sharerUserId())
                .sharerName(record.sharerName())
                .build();
    }
}
