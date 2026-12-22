package com.moneyminder.domain.sharing.share.domain;

import com.moneyminder.domain.sharing.share.domain.type.RecordShareState;
import com.moneyminder.domain.sharing.share.domain.type.RecordShareVia;
import java.time.LocalDate;
import lombok.Builder;
import lombok.Getter;
import org.springframework.util.Assert;

/**
 * 끈 기록도 행을 OPTED_OUT 으로 남긴다. 그래야 카드 규칙이 그 기록을 다시 공유하지 않는다.
 */
@Getter
public class RecordShare {

    private final Long id;
    private final Long accountBookId;
    private final Long userId;
    private Long groupId;
    private RecordShareState state;
    private RecordShareVia via;
    private LocalDate transactionDate;

    @Builder
    private RecordShare(Long id, Long accountBookId, Long userId, Long groupId, RecordShareState state,
            RecordShareVia via, LocalDate transactionDate) {
        Assert.notNull(accountBookId, "accountBookId must not be null");
        Assert.notNull(userId, "userId must not be null");
        Assert.notNull(groupId, "groupId must not be null");
        Assert.notNull(state, "state must not be null");
        Assert.notNull(via, "via must not be null");
        Assert.notNull(transactionDate, "transactionDate must not be null");

        this.id = id;
        this.accountBookId = accountBookId;
        this.userId = userId;
        this.groupId = groupId;
        this.state = state;
        this.via = via;
        this.transactionDate = transactionDate;
    }

    public static RecordShare manual(ShareableRecord record, Long groupId) {
        return shared(record, groupId, RecordShareVia.MANUAL);
    }

    public static RecordShare byRule(ShareableRecord record, Long groupId) {
        return shared(record, groupId, RecordShareVia.RULE);
    }

    public static RecordShare optedOutOf(AutoShareRule rule, ShareableRecord record) {
        RecordShare share = byRule(record, rule.getGroupId());
        share.optOut();

        return share;
    }

    private static RecordShare shared(ShareableRecord record, Long groupId, RecordShareVia via) {
        return RecordShare.builder()
                .accountBookId(record.accountId())
                .userId(record.userId())
                .groupId(groupId)
                .state(RecordShareState.SHARED)
                .via(via)
                .transactionDate(record.transactionDate())
                .build();
    }

    public void shareManually(Long groupId) {
        Assert.notNull(groupId, "groupId must not be null");

        this.groupId = groupId;
        this.state = RecordShareState.SHARED;
        this.via = RecordShareVia.MANUAL;
    }

    public void optOut() {
        this.state = RecordShareState.OPTED_OUT;
    }

    public void changeDate(LocalDate transactionDate) {
        Assert.notNull(transactionDate, "transactionDate must not be null");

        this.transactionDate = transactionDate;
    }

    public boolean isShared() {
        return RecordShareState.SHARED.equals(state);
    }
}
