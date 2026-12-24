package com.moneyminder.domain.sharing.share.adapter.out.persistence.entity;

import com.moneyminder.domain.sharing.share.domain.RecordShare;
import com.moneyminder.domain.sharing.share.domain.type.RecordShareState;
import com.moneyminder.domain.sharing.share.domain.type.RecordShareVia;
import com.moneyminder.global.base.BaseTimeEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Index;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import java.time.LocalDate;
import lombok.AccessLevel;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.Comment;
import org.hibernate.annotations.DynamicUpdate;

@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@DynamicUpdate
@Entity
@Table(name = "record_share", indexes = {
        @Index(name = "idx_record_share_group_state_date", columnList = "group_id, state, transaction_date")
}, uniqueConstraints = {
        @UniqueConstraint(name = "uk_record_share_account_book", columnNames = {"account_book_id"})
})
public class RecordShareEntity extends BaseTimeEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Comment("기록 공유 고유 식별자")
    private Long id;

    @Column(nullable = false)
    @Comment("공유한 가계부 기록 식별자")
    private Long accountBookId;

    @Column(nullable = false)
    @Comment("공유 그룹 식별자")
    private Long groupId;

    @Column(nullable = false)
    @Comment("기록 주인 식별자")
    private Long userId;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 10)
    @Comment("상태 (SHARED, OPTED_OUT). 끈 기록도 남겨 카드 규칙이 다시 공유하지 않게 한다")
    private RecordShareState state;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 10)
    @Comment("공유한 길 (RULE, MANUAL)")
    private RecordShareVia via;

    @Column(nullable = false)
    @Comment("기록 거래일의 사본. 그룹 월 조회에 쓴다")
    private LocalDate transactionDate;

    @Builder
    private RecordShareEntity(Long id, Long accountBookId, Long groupId, Long userId, RecordShareState state,
            RecordShareVia via, LocalDate transactionDate) {
        this.id = id;
        this.accountBookId = accountBookId;
        this.groupId = groupId;
        this.userId = userId;
        this.state = state;
        this.via = via;
        this.transactionDate = transactionDate;
    }

    public static RecordShareEntity from(RecordShare share) {
        return RecordShareEntity.builder()
                .id(share.getId())
                .accountBookId(share.getAccountBookId())
                .groupId(share.getGroupId())
                .userId(share.getUserId())
                .state(share.getState())
                .via(share.getVia())
                .transactionDate(share.getTransactionDate())
                .build();
    }

    public void update(RecordShare share) {
        this.groupId = share.getGroupId();
        this.state = share.getState();
        this.via = share.getVia();
        this.transactionDate = share.getTransactionDate();
    }

    public RecordShare toDomain() {
        return RecordShare.builder()
                .id(id)
                .accountBookId(accountBookId)
                .groupId(groupId)
                .userId(userId)
                .state(state)
                .via(via)
                .transactionDate(transactionDate)
                .build();
    }
}
