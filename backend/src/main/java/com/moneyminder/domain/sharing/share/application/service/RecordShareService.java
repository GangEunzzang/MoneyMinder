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
import com.moneyminder.domain.sharing.share.application.port.out.SharedRecordView;
import com.moneyminder.domain.sharing.share.application.port.out.SharingGroup;
import com.moneyminder.domain.sharing.share.application.port.out.SharingGroupReader;
import com.moneyminder.domain.sharing.share.domain.AutoShareRule;
import com.moneyminder.domain.sharing.share.domain.RecordShare;
import com.moneyminder.domain.sharing.share.domain.ShareableRecord;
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
    @Transactional
    public RecordShareRes share(RecordShareServiceShareReq request) {
        ShareableRecord record = ledgerReader.getOwned(request.accountId(), request.userId());
        record.requireReviewed();
        SharingGroup group = groupReader.getAsMember(request.groupId(), request.userId());

        RecordShare share = recordShareRepository.findByAccountBookId(record.accountId())
                .orElseGet(() -> RecordShare.manual(record, group.groupId()));
        share.shareManually(group.groupId());
        share.changeDate(record.transactionDate());

        return RecordShareRes.of(recordShareRepository.save(share), Optional.of(group));
    }

    @Override
    @Transactional
    public void optOut(RecordShareServiceRecordReq request) {
        ShareableRecord record = ledgerReader.getOwned(request.accountId(), request.userId());

        Optional<RecordShare> share = recordShareRepository.findByAccountBookId(request.accountId());
        if (share.isEmpty()) {
            optOutBeforeRule(record);
            return;
        }

        share.get().optOut();
        recordShareRepository.save(share.get());
    }

    // 자동 공유는 기록이 저장된 뒤에 따로 온다. 먼저 끈 것을 남겨 두지 않으면 뒤늦게 공유된다
    private void optOutBeforeRule(ShareableRecord record) {
        if (record.paymentMethodId() == null) {
            return;
        }

        ruleRepository.findByPaymentMethodId(record.paymentMethodId())
                .filter(rule -> rule.isOwnedBy(record.userId()))
                .ifPresent(rule -> recordShareRepository.save(RecordShare.optedOutOf(rule, record)));
    }

    // 이벤트는 커밋 뒤에 따로 오므로, 그 사이 지워졌거나 바뀐 기록은 가계부에서 다시 읽어 판단한다
    @Override
    @Transactional
    public void shareByRule(RecordShareServiceRuleReq request) {
        if (request.needsReview() || request.paymentMethodId() == null) {
            return;
        }

        Optional<AutoShareRule> rule = ruleRepository.findByPaymentMethodId(request.paymentMethodId())
                .filter(found -> found.isOwnedBy(request.userId()));
        if (rule.isEmpty() || recordShareRepository.existsByAccountBookId(request.accountId())) {
            return;
        }

        Long groupId = rule.get().getGroupId();
        if (!groupReader.isMember(groupId, request.userId())) {
            return;
        }

        ledgerReader.find(request.accountId())
                .filter(ShareableRecord::isRuleShareable)
                .ifPresent(record -> recordShareRepository.save(RecordShare.byRule(record, groupId)));
    }

    @Override
    @Transactional
    public void changeDate(RecordShareServiceDateReq request) {
        Optional<RecordShare> share = recordShareRepository.findByAccountBookId(request.accountId());
        if (share.isEmpty()) {
            return;
        }

        share.get().changeDate(request.transactionDate());
        recordShareRepository.save(share.get());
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
                .map(groupId -> new GroupSpentRes(groupId, spent.getOrDefault(groupId, BigInteger.ZERO)))
                .toList();
    }

    @Override
    @Transactional(readOnly = true)
    public MemberExpenseRes getMemberExpenses(ShareServiceMemberReq request) {
        List<SharedRecordView> expenses = viewsOf(recordShareRepository.findSharedBy(request.groupId(),
                request.userId())).values().stream()
                .filter(SharedRecordView::isExpense)
                .toList();

        return new MemberExpenseRes(expenses.size(), expenses.stream()
                .map(SharedRecordView::amount)
                .reduce(BigInteger.ZERO, BigInteger::add));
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
