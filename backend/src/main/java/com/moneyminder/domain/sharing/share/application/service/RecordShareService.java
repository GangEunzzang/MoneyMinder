package com.moneyminder.domain.sharing.share.application.service;

import com.moneyminder.domain.sharing.share.application.port.in.RecordShareQuery;
import com.moneyminder.domain.sharing.share.application.port.in.RecordShareUseCase;
import com.moneyminder.domain.sharing.share.application.port.in.dto.request.RecordShareServiceDateReq;
import com.moneyminder.domain.sharing.share.application.port.in.dto.request.RecordShareServiceDeletedReq;
import com.moneyminder.domain.sharing.share.application.port.in.dto.request.RecordShareServiceGroupMonthReq;
import com.moneyminder.domain.sharing.share.application.port.in.dto.request.RecordShareServiceMyMonthReq;
import com.moneyminder.domain.sharing.share.application.port.in.dto.request.RecordShareServiceRecordReq;
import com.moneyminder.domain.sharing.share.application.port.in.dto.request.RecordShareServiceRuleReq;
import com.moneyminder.domain.sharing.share.application.port.in.dto.request.RecordShareServiceShareReq;
import com.moneyminder.domain.sharing.share.application.port.in.dto.request.ShareServiceMemberLeftReq;
import com.moneyminder.domain.sharing.share.application.port.in.dto.request.ShareServiceMemberReq;
import com.moneyminder.domain.sharing.share.application.port.in.dto.request.ShareServiceWithdrawReq;
import com.moneyminder.domain.sharing.share.application.port.in.dto.response.GroupSpentRes;
import com.moneyminder.domain.sharing.share.application.port.in.dto.response.MemberExpenseRes;
import com.moneyminder.domain.sharing.share.application.port.in.dto.response.RecordShareRes;
import com.moneyminder.domain.sharing.share.application.port.in.dto.response.SharedRecordRes;
import com.moneyminder.domain.sharing.share.application.port.out.AutoShareRuleRepository;
import com.moneyminder.domain.sharing.share.application.port.out.LedgerRecordReader;
import com.moneyminder.domain.sharing.share.application.port.out.RecordShareRepository;
import com.moneyminder.domain.sharing.share.application.port.out.SharingGroupReader;
import com.moneyminder.domain.sharing.share.domain.AutoShareRule;
import com.moneyminder.domain.sharing.share.domain.RecordShare;
import com.moneyminder.domain.sharing.share.domain.ShareableRecord;
import com.moneyminder.domain.sharing.share.domain.SharedRecordView;
import com.moneyminder.domain.sharing.share.domain.SharingGroup;
import com.moneyminder.global.exception.BaseException;
import com.moneyminder.global.exception.ResultCode;
import java.math.BigInteger;
import java.util.Collection;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;

@RequiredArgsConstructor
@Service
public class RecordShareService implements RecordShareUseCase, RecordShareQuery {

    private static final Comparator<SharedRecordRes> LATEST_FIRST = Comparator
            .comparing(SharedRecordRes::transactionDate)
            .thenComparing(SharedRecordRes::accountId)
            .reversed();

    private final RecordShareRepository recordShareRepository;
    private final AutoShareRuleRepository ruleRepository;
    private final LedgerRecordReader ledgerReader;
    private final SharingGroupReader groupReader;

    @Override
    @Transactional(isolation = Isolation.READ_COMMITTED)
    public RecordShareRes share(RecordShareServiceShareReq request) {
        ShareableRecord record = ledgerReader.getOwned(request.accountId(), request.userId());
        record.requireReviewed();
        SharingGroup group = groupReader.getAsMember(request.groupId(), request.userId());

        RecordShare share = lockOrInsert(RecordShare.manual(record, group.groupId()));
        share.shareManually(group.groupId());

        return RecordShareRes.of(followLedger(share), Optional.of(group));
    }

    @Override
    @Transactional(isolation = Isolation.READ_COMMITTED)
    public void optOut(RecordShareServiceRecordReq request) {
        ShareableRecord record = ledgerReader.getOwned(request.accountId(), request.userId());

        recordShareRepository.findByAccountBookIdForUpdate(request.accountId())
                .or(() -> insertOptOutBeforeRule(record))
                .ifPresent(share -> {
                    share.optOut();
                    recordShareRepository.save(share);
                });
    }

    // 자동 공유는 기록이 저장된 뒤에 따로 온다. 먼저 끈 것을 남겨 두지 않으면 뒤늦게 공유된다
    private Optional<RecordShare> insertOptOutBeforeRule(ShareableRecord record) {
        return ruleOf(record).map(rule -> lockOrInsert(RecordShare.optedOutOf(rule, record)));
    }

    // 이벤트는 커밋 뒤에 따로 오므로, 그 사이 지워졌거나 바뀐 기록은 가계부에서 다시 읽어 판단한다
    @Override
    @Transactional(isolation = Isolation.READ_COMMITTED)
    public void shareByRule(RecordShareServiceRuleReq request) {
        if (!request.hasPaymentMethod()) {
            return;
        }

        ledgerReader.find(request.accountId())
                .filter(ShareableRecord::isRuleShareable)
                .ifPresent(this::shareByRule);
    }

    private void shareByRule(ShareableRecord record) {
        ruleOf(record)
                .filter(rule -> groupReader.isMember(rule.getGroupId(), record.userId()))
                .map(rule -> RecordShare.byRule(record, rule.getGroupId()))
                .filter(recordShareRepository::insertIfAbsent)
                .flatMap(share -> recordShareRepository.findByAccountBookIdForUpdate(share.getAccountBookId()))
                .ifPresent(this::followLedger);
    }

    @Override
    @Transactional(isolation = Isolation.READ_COMMITTED)
    public void changeDate(RecordShareServiceDateReq request) {
        recordShareRepository.findByAccountBookIdForUpdate(request.accountId()).ifPresent(this::followLedger);
    }

    /** 행을 잠근 뒤에 읽은 가계부가 최신이다. 잠그기 전에 읽은 날짜를 쓰면 동시에 고친 날짜를 되돌린다. */
    private RecordShare followLedger(RecordShare share) {
        Optional<ShareableRecord> record = ledgerReader.find(share.getAccountBookId());
        if (record.isEmpty()) {
            recordShareRepository.deleteByAccountBookId(share.getAccountBookId());
            return share;
        }

        share.changeDate(record.get().transactionDate());

        return recordShareRepository.save(share);
    }

    private RecordShare lockOrInsert(RecordShare initial) {
        Long accountId = initial.getAccountBookId();

        return recordShareRepository.findByAccountBookIdForUpdate(accountId).orElseGet(() -> {
            recordShareRepository.insertIfAbsent(initial);
            return recordShareRepository.findByAccountBookIdForUpdate(accountId)
                    .orElseThrow(() -> new BaseException(ResultCode.ACCOUNT_BOOK_NOT_FOUND));
        });
    }

    private Optional<AutoShareRule> ruleOf(ShareableRecord record) {
        return Optional.ofNullable(record.paymentMethodId())
                .flatMap(ruleRepository::findByPaymentMethodId)
                .filter(rule -> rule.isOwnedBy(record.userId()));
    }

    @Override
    @Transactional
    public void deleteOf(RecordShareServiceDeletedReq request) {
        recordShareRepository.deleteByAccountBookId(request.accountId());
    }

    @Override
    @Transactional
    public void removeMember(ShareServiceMemberLeftReq request) {
        recordShareRepository.deleteByGroupIdAndUserId(request.groupId(), request.userId());
    }

    @Override
    @Transactional
    public void withdraw(ShareServiceWithdrawReq request) {
        recordShareRepository.deleteByUserId(request.userId());
    }

    @Override
    @Transactional(readOnly = true)
    public RecordShareRes getShare(RecordShareServiceRecordReq request) {
        ledgerReader.getOwned(request.accountId(), request.userId());

        return recordShareRepository.findByAccountBookId(request.accountId())
                .map(share -> RecordShareRes.of(share,
                        groupReader.findAsMember(share.getGroupId(), request.userId())))
                .orElseGet(() -> RecordShareRes.notShared(request.accountId()));
    }

    // 나간 멤버의 행은 MemberLeft 를 처리하기 전에도 보이지 않게 지금 멤버의 것만 남긴다
    @Override
    @Transactional(readOnly = true)
    public List<SharedRecordRes> getGroupRecords(RecordShareServiceGroupMonthReq request) {
        SharingGroup group = groupReader.getAsMember(request.groupId(), request.userId());

        List<RecordShare> shares = recordShareRepository.findSharedInMonth(group.groupId(), request.month()).stream()
                .filter(share -> group.hasMember(share.getUserId()))
                .toList();
        Map<Long, SharedRecordView> records = viewsOf(shares);

        return shares.stream()
                .filter(share -> records.containsKey(share.getAccountBookId()))
                .filter(share -> records.get(share.getAccountBookId()).isIn(request.month()))
                .map(share -> SharedRecordRes.of(share, records.get(share.getAccountBookId()), group))
                .sorted(LATEST_FIRST)
                .toList();
    }

    @Override
    @Transactional(readOnly = true)
    public List<GroupSpentRes> getMyGroupsSpent(RecordShareServiceMyMonthReq request) {
        Map<Long, Set<Long>> members = groupReader.findMemberIdsOfMyGroups(request.userId());
        List<RecordShare> shares = recordShareRepository.findSharedInMonth(members.keySet(), request.month()).stream()
                .filter(share -> members.get(share.getGroupId()).contains(share.getUserId()))
                .toList();
        Map<Long, SharedRecordView> records = viewsOf(shares);

        Map<Long, BigInteger> spent = new HashMap<>();
        for (RecordShare share : shares) {
            SharedRecordView record = records.get(share.getAccountBookId());
            if (record != null && record.isExpense() && record.isIn(request.month())) {
                spent.merge(share.getGroupId(), record.amount(), BigInteger::add);
            }
        }

        return members.keySet().stream()
                .map(groupId -> GroupSpentRes.of(groupId, spent.getOrDefault(groupId, BigInteger.ZERO)))
                .toList();
    }

    @Override
    @Transactional(readOnly = true)
    public MemberExpenseRes getMemberExpenses(ShareServiceMemberReq request) {
        List<SharedRecordView> expenses = viewsOf(recordShareRepository.findSharedBy(request.groupId(),
                request.userId())).values().stream()
                .filter(SharedRecordView::isExpense)
                .toList();

        return MemberExpenseRes.from(expenses);
    }

    private Map<Long, SharedRecordView> viewsOf(Collection<RecordShare> shares) {
        if (shares.isEmpty()) {
            return Map.of();
        }

        return ledgerReader.findViews(shares.stream()
                        .map(RecordShare::getAccountBookId)
                        .toList()).stream()
                .collect(Collectors.toMap(SharedRecordView::accountId, Function.identity()));
    }
}
