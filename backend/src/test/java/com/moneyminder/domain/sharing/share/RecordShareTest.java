package com.moneyminder.domain.sharing.share;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.moneyminder.domain.sharing.share.domain.RecordShare;
import com.moneyminder.domain.sharing.share.domain.ShareableRecord;
import com.moneyminder.domain.sharing.share.domain.type.RecordShareState;
import com.moneyminder.domain.sharing.share.domain.type.RecordShareVia;
import com.moneyminder.global.exception.BaseException;
import com.moneyminder.global.exception.ResultCode;
import java.math.BigInteger;
import java.time.LocalDate;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

class RecordShareTest {

    private static final Long GROUP = 1L;
    private static final Long OTHER_GROUP = 2L;
    private static final LocalDate DATE = LocalDate.of(2026, 12, 3);

    @DisplayName("직접 공유하면 기록의 거래일을 담아 MANUAL 로 공유된다.")
    @Test
    void whenManual_thenSharedManually() {
        RecordShare share = RecordShare.manual(기록(false), GROUP);

        assertThat(share.getState()).isEqualTo(RecordShareState.SHARED);
        assertThat(share.getVia()).isEqualTo(RecordShareVia.MANUAL);
        assertThat(share.getGroupId()).isEqualTo(GROUP);
        assertThat(share.getAccountBookId()).isEqualTo(10L);
        assertThat(share.getUserId()).isEqualTo(20L);
        assertThat(share.getTransactionDate()).isEqualTo(DATE);
        assertThat(share.isShared()).isTrue();
    }

    @DisplayName("규칙으로 공유하면 RULE 로 남는다.")
    @Test
    void whenByRule_thenSharedByRule() {
        RecordShare share = RecordShare.byRule(기록(false), GROUP);

        assertThat(share.getState()).isEqualTo(RecordShareState.SHARED);
        assertThat(share.getVia()).isEqualTo(RecordShareVia.RULE);
    }

    @DisplayName("공유를 끄면 그룹은 기억한 채 OPTED_OUT 이 된다.")
    @Test
    void whenOptOut_thenOptedOut() {
        RecordShare share = RecordShare.byRule(기록(false), GROUP);

        share.optOut();

        assertThat(share.getState()).isEqualTo(RecordShareState.OPTED_OUT);
        assertThat(share.isShared()).isFalse();
        assertThat(share.getGroupId()).isEqualTo(GROUP);
    }

    @DisplayName("끈 기록을 직접 다시 공유하면 OPTED_OUT 이 풀리고 MANUAL 이 된다.")
    @Test
    void whenShareManuallyAfterOptOut_thenSharedAgain() {
        RecordShare share = RecordShare.byRule(기록(false), GROUP);
        share.optOut();

        share.shareManually(GROUP);

        assertThat(share.getState()).isEqualTo(RecordShareState.SHARED);
        assertThat(share.getVia()).isEqualTo(RecordShareVia.MANUAL);
    }

    @DisplayName("다른 그룹으로 직접 공유하면 그 그룹으로 옮겨진다.")
    @Test
    void whenShareManuallyToOtherGroup_thenMoved() {
        RecordShare share = RecordShare.manual(기록(false), GROUP);

        share.shareManually(OTHER_GROUP);

        assertThat(share.getGroupId()).isEqualTo(OTHER_GROUP);
        assertThat(share.getState()).isEqualTo(RecordShareState.SHARED);
    }

    @DisplayName("거래일이 바뀌면 사본도 바뀐다.")
    @Test
    void whenChangeDate_thenDateCopied() {
        RecordShare share = RecordShare.manual(기록(false), GROUP);

        share.changeDate(DATE.plusMonths(1));

        assertThat(share.getTransactionDate()).isEqualTo(DATE.plusMonths(1));
    }

    @DisplayName("확인이 필요한 기록은 공유할 수 없다고 알린다.")
    @Test
    void whenNeedsReview_thenRejected() {
        assertThatThrownBy(() -> 기록(true).requireReviewed())
                .isInstanceOf(BaseException.class)
                .extracting("resultCode")
                .isEqualTo(ResultCode.RECORD_SHARE_NEEDS_REVIEW);
    }

    @DisplayName("카드 규칙은 카드로 낸, 확인을 마친 지출만 공유한다.")
    @Test
    void whenRuleShareable_thenReviewedExpenseOnly() {
        ShareableRecord income = ShareableRecord.builder()
                .accountId(10L).userId(20L).amount(BigInteger.ONE).transactionDate(DATE).expense(false)
                .paymentMethodId(30L).build();
        ShareableRecord cash = ShareableRecord.builder()
                .accountId(10L).userId(20L).amount(BigInteger.ONE).transactionDate(DATE).expense(true).build();

        assertThat(기록(false).isRuleShareable()).isTrue();
        assertThat(기록(true).isRuleShareable()).isFalse();
        assertThat(income.isRuleShareable()).isFalse();
        assertThat(cash.isRuleShareable()).isFalse();
    }

    private ShareableRecord 기록(boolean needsReview) {
        return ShareableRecord.builder()
                .accountId(10L)
                .userId(20L)
                .amount(BigInteger.valueOf(1_000))
                .transactionDate(DATE)
                .expense(true)
                .needsReview(needsReview)
                .paymentMethodId(30L)
                .build();
    }
}
