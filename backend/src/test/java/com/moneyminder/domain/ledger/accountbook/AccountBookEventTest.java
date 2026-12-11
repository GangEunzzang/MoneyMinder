package com.moneyminder.domain.ledger.accountbook;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.BDDMockito.willReturn;

import com.moneyminder.domain.ledger.accountbook.application.port.in.dto.request.AccountBookServiceAutoRecordReq;
import com.moneyminder.domain.ledger.accountbook.application.port.in.dto.request.AccountBookServiceCancelCaptureReq;
import com.moneyminder.domain.ledger.accountbook.application.port.in.dto.request.AccountBookServiceCreateReq;
import com.moneyminder.domain.ledger.accountbook.application.port.in.dto.request.AccountBookServiceUpdateReq;
import com.moneyminder.domain.ledger.accountbook.application.port.in.dto.response.AccountBookRes;
import com.moneyminder.domain.ledger.accountbook.application.port.out.AccountBookRepository;
import com.moneyminder.domain.ledger.accountbook.application.port.out.CategoryReader;
import com.moneyminder.domain.ledger.accountbook.application.service.AccountBookService;
import com.moneyminder.domain.ledger.accountbook.domain.event.AccountBookDeleted;
import com.moneyminder.domain.ledger.accountbook.domain.event.AccountBookRecorded;
import com.moneyminder.domain.ledger.accountbook.domain.event.AccountBookReviewed;
import com.moneyminder.domain.ledger.accountbook.domain.event.AccountBookUpdated;
import com.moneyminder.domain.ledger.accountbook.domain.type.RecordSource;
import com.moneyminder.domain.ledger.paymentmethod.application.port.in.PaymentMethodUseCase;
import com.moneyminder.domain.ledger.paymentmethod.application.port.in.dto.request.PaymentMethodServiceCreateReq;
import com.moneyminder.domain.ledger.paymentmethod.domain.type.PaymentKind;
import com.moneyminder.global.exception.BaseException;
import java.math.BigInteger;
import java.time.LocalDate;
import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.mock.mockito.SpyBean;
import org.springframework.test.context.event.ApplicationEvents;
import org.springframework.test.context.event.RecordApplicationEvents;

@RecordApplicationEvents
@SpringBootTest
class AccountBookEventTest {

    private static final Long USER_ID = 501L;
    private static final Long OTHER_ID = 502L;
    private static final String CATEGORY = "이벤트카테고리";
    private static final LocalDate DATE = LocalDate.of(2026, 12, 11);

    @Autowired
    private AccountBookService accountBookService;

    @Autowired
    private AccountBookRepository accountBookRepository;

    @Autowired
    private PaymentMethodUseCase paymentMethodUseCase;

    @Autowired
    private ApplicationEvents events;

    @SpyBean
    private CategoryReader categoryReader;

    private Long cardId;

    @BeforeEach
    void setUp() {
        accountBookRepository.deleteAllInBatch();
        willReturn(true).given(categoryReader).isUsableBy(eq(CATEGORY), any());
        cardId = paymentMethodUseCase.create(PaymentMethodServiceCreateReq.builder()
                .userId(USER_ID)
                .name("이벤트카드")
                .kind(PaymentKind.CARD)
                .build()).paymentMethodId();
        events.clear();
    }

    @DisplayName("새로 기록하면 기록 이벤트가 결제수단 · 날짜 · 확인 대기 여부를 담아 한 번 나간다.")
    @Test
    void whenCreate_thenRecorded() {
        AccountBookRes created = accountBookService.create(캡처("k-1", true));

        assertThat(events.stream(AccountBookRecorded.class))
                .containsExactly(new AccountBookRecorded(created.accountId(), USER_ID, cardId, DATE, true));
    }

    @DisplayName("같은 캡처 키로 다시 올라와 있던 기록을 돌려줄 때는 이벤트를 내지 않는다.")
    @Test
    void whenCreateWithSameCaptureKey_thenNoEvent() {
        accountBookService.create(캡처("k-2", false));
        events.clear();

        accountBookService.create(캡처("k-2", false));

        assertThat(ledgerEvents()).isEmpty();
    }

    @DisplayName("고정지출 자동기록도 기록 이벤트를 낸다.")
    @Test
    void whenAutoRecord_thenRecorded() {
        accountBookService.autoRecord(AccountBookServiceAutoRecordReq.builder()
                .userId(USER_ID)
                .categoryCode(CATEGORY)
                .amount(BigInteger.valueOf(9_900))
                .transactionDate(DATE)
                .merchant("구독")
                .paymentMethodId(cardId)
                .build());

        Long accountId = accountBookRepository.findByUserId(USER_ID).get(0).getAccountId();
        assertThat(events.stream(AccountBookRecorded.class))
                .containsExactly(new AccountBookRecorded(accountId, USER_ID, cardId, DATE, false));
    }

    @DisplayName("확인하면 확인 이벤트가 나간다.")
    @Test
    void whenMarkReviewed_thenReviewed() {
        Long accountId = accountBookService.create(캡처("k-3", true)).accountId();
        events.clear();

        accountBookService.markReviewed(accountId, USER_ID);

        assertThat(ledgerEvents()).containsExactly(new AccountBookReviewed(accountId, USER_ID, cardId, DATE));
    }

    @DisplayName("고치면 바뀐 날짜를 담은 수정 이벤트가 나간다.")
    @Test
    void whenUpdate_thenUpdated() {
        Long accountId = accountBookService.create(캡처("k-4", false)).accountId();
        events.clear();

        accountBookService.update(AccountBookServiceUpdateReq.builder()
                .accountId(accountId)
                .userId(USER_ID)
                .categoryCode(CATEGORY)
                .amount(BigInteger.valueOf(7_000))
                .transactionDate(DATE.plusDays(1))
                .build());

        assertThat(ledgerEvents()).containsExactly(new AccountBookUpdated(accountId, USER_ID, DATE.plusDays(1)));
    }

    @DisplayName("지우면 삭제 이벤트가 나간다.")
    @Test
    void whenDelete_thenDeleted() {
        Long accountId = accountBookService.create(캡처("k-5", false)).accountId();
        events.clear();

        accountBookService.delete(accountId, USER_ID);

        assertThat(ledgerEvents()).containsExactly(new AccountBookDeleted(accountId, USER_ID));
    }

    @DisplayName("자동기록을 취소해도 삭제 이벤트가 나간다.")
    @Test
    void whenCancelCapture_thenDeleted() {
        Long accountId = accountBookService.create(캡처("k-6", true)).accountId();
        events.clear();

        accountBookService.cancelCapture(AccountBookServiceCancelCaptureReq.builder()
                .userId(USER_ID)
                .captureKey("k-6")
                .build());

        assertThat(ledgerEvents()).containsExactly(new AccountBookDeleted(accountId, USER_ID));
    }

    @DisplayName("남의 기록을 지우려다 거부되면 이벤트를 내지 않는다.")
    @Test
    void whenDeleteOthers_thenNoEvent() {
        Long accountId = accountBookService.create(캡처("k-7", false)).accountId();
        events.clear();

        assertThatThrownBy(() -> accountBookService.delete(accountId, OTHER_ID)).isInstanceOf(BaseException.class);

        assertThat(ledgerEvents()).isEmpty();
    }

    private List<Object> ledgerEvents() {
        return events.stream(Object.class)
                .filter(event -> event.getClass().getPackageName().startsWith("com.moneyminder"))
                .toList();
    }

    private AccountBookServiceCreateReq 캡처(String captureKey, boolean needsReview) {
        return AccountBookServiceCreateReq.builder()
                .userId(USER_ID)
                .categoryCode(CATEGORY)
                .amount(BigInteger.valueOf(5_500))
                .transactionDate(DATE)
                .paymentMethodId(cardId)
                .merchant("스타벅스")
                .source(RecordSource.NOTIFICATION)
                .captureKey(captureKey)
                .needsReview(needsReview)
                .build();
    }
}
