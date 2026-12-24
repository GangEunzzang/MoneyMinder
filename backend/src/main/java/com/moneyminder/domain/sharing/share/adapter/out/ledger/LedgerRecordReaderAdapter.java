package com.moneyminder.domain.sharing.share.adapter.out.ledger;

import com.moneyminder.domain.ledger.accountbook.application.port.in.AccountBookQuery;
import com.moneyminder.domain.ledger.accountbook.application.port.in.dto.request.AccountBookServicePaymentMethodMonthReq;
import com.moneyminder.domain.ledger.accountbook.application.port.in.dto.response.AccountBookRes;
import com.moneyminder.domain.ledger.accountbook.application.port.in.dto.response.AccountBookShareRes;
import com.moneyminder.domain.ledger.paymentmethod.application.port.in.PaymentMethodQuery;
import com.moneyminder.domain.sharing.share.application.port.out.LedgerRecordReader;
import com.moneyminder.domain.sharing.share.domain.AutoShareRule;
import com.moneyminder.domain.sharing.share.domain.ShareCard;
import com.moneyminder.domain.sharing.share.domain.ShareableRecord;
import com.moneyminder.domain.sharing.share.domain.SharedRecordView;
import java.time.YearMonth;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

@RequiredArgsConstructor
@Component
public class LedgerRecordReaderAdapter implements LedgerRecordReader {

    private static final String EXPENSE = "EXPENSE";

    private final AccountBookQuery accountBookQuery;
    private final PaymentMethodQuery paymentMethodQuery;

    @Override
    public ShareableRecord getOwned(Long accountId, Long userId) {
        AccountBookRes record = accountBookQuery.getById(accountId, userId);

        return ShareableRecord.builder()
                .accountId(record.accountId())
                .userId(userId)
                .amount(record.amount())
                .transactionDate(record.transactionDate())
                .expense(EXPENSE.equals(String.valueOf(record.categoryType())))
                .needsReview(record.needsReview())
                .paymentMethodId(record.paymentMethodId())
                .build();
    }

    @Override
    public Optional<ShareableRecord> find(Long accountId) {
        return accountBookQuery.findByIds(List.of(accountId)).stream()
                .findFirst()
                .map(this::toShareable);
    }

    @Override
    public List<ShareableRecord> findOfRuleInMonth(AutoShareRule rule, YearMonth month) {
        return accountBookQuery.findByPaymentMethodInMonth(AccountBookServicePaymentMethodMonthReq.builder()
                        .userId(rule.getUserId())
                        .paymentMethodId(rule.getPaymentMethodId())
                        .month(month)
                        .build()).stream()
                .map(this::toShareable)
                .toList();
    }

    @Override
    public List<SharedRecordView> findViews(Collection<Long> accountIds) {
        return accountBookQuery.findByIds(accountIds).stream()
                .map(record -> SharedRecordView.builder()
                        .accountId(record.accountId())
                        .amount(record.amount())
                        .transactionDate(record.transactionDate())
                        .merchant(record.merchant())
                        .categoryCode(record.categoryCode())
                        .categoryName(record.categoryName())
                        .categoryType(record.categoryType())
                        .defaultCategory(record.defaultCategory())
                        .build())
                .toList();
    }

    @Override
    public void requirePaymentMethodOwner(Long paymentMethodId, Long userId) {
        paymentMethodQuery.getById(paymentMethodId, userId);
    }

    @Override
    public List<ShareCard> findCards(Long userId) {
        return paymentMethodQuery.getByUserId(userId).stream()
                .map(card -> ShareCard.builder()
                        .paymentMethodId(card.paymentMethodId())
                        .name(card.name())
                        .kind(String.valueOf(card.kind()))
                        .color(card.color())
                        .sortOrder(card.sortOrder())
                        .build())
                .toList();
    }

    private ShareableRecord toShareable(AccountBookShareRes record) {
        return ShareableRecord.builder()
                .accountId(record.accountId())
                .userId(record.userId())
                .amount(record.amount())
                .transactionDate(record.transactionDate())
                .expense(EXPENSE.equals(record.categoryType()))
                .needsReview(record.needsReview())
                .paymentMethodId(record.paymentMethodId())
                .build();
    }
}
