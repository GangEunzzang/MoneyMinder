package com.moneyminder.domain.sharing.share.application.service;

import com.moneyminder.domain.sharing.share.application.port.in.AutoShareRuleQuery;
import com.moneyminder.domain.sharing.share.application.port.in.AutoShareRuleUseCase;
import com.moneyminder.domain.sharing.share.application.port.in.dto.request.AutoShareRuleServiceCardReq;
import com.moneyminder.domain.sharing.share.application.port.in.dto.request.AutoShareRuleServiceDeletedReq;
import com.moneyminder.domain.sharing.share.application.port.in.dto.request.AutoShareRuleServiceGroupReq;
import com.moneyminder.domain.sharing.share.application.port.in.dto.request.AutoShareRuleServicePreviewReq;
import com.moneyminder.domain.sharing.share.application.port.in.dto.request.AutoShareRuleServiceTurnOnReq;
import com.moneyminder.domain.sharing.share.application.port.in.dto.request.ShareServiceMemberLeftReq;
import com.moneyminder.domain.sharing.share.application.port.in.dto.request.ShareServiceMemberReq;
import com.moneyminder.domain.sharing.share.application.port.in.dto.request.ShareServiceWithdrawReq;
import com.moneyminder.domain.sharing.share.application.port.in.dto.response.AutoShareCardRes;
import com.moneyminder.domain.sharing.share.application.port.in.dto.response.AutoSharePreviewRes;
import com.moneyminder.domain.sharing.share.application.port.in.dto.response.AutoShareRuleRes;
import com.moneyminder.domain.sharing.share.application.port.in.dto.response.AutoShareRuleStateRes;
import com.moneyminder.domain.sharing.share.application.port.out.AutoShareRuleRepository;
import com.moneyminder.domain.sharing.share.application.port.out.LedgerRecordReader;
import com.moneyminder.domain.sharing.share.application.port.out.RecordShareRepository;
import com.moneyminder.domain.sharing.share.application.port.out.ShareCard;
import com.moneyminder.domain.sharing.share.application.port.out.SharingGroupReader;
import com.moneyminder.domain.sharing.share.domain.AutoShareRule;
import com.moneyminder.domain.sharing.share.domain.RecordShare;
import com.moneyminder.domain.sharing.share.domain.ShareableRecord;
import java.time.Clock;
import java.time.YearMonth;
import java.util.Comparator;
import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@RequiredArgsConstructor
@Service
public class AutoShareRuleService implements AutoShareRuleUseCase, AutoShareRuleQuery {

    private final AutoShareRuleRepository ruleRepository;
    private final RecordShareRepository recordShareRepository;
    private final LedgerRecordReader ledgerReader;
    private final SharingGroupReader groupReader;
    private final Clock clock;

    @Override
    @Transactional
    public AutoShareRuleRes turnOn(AutoShareRuleServiceTurnOnReq request) {
        ledgerReader.requirePaymentMethodOwner(request.paymentMethodId(), request.userId());
        groupReader.getAsMember(request.groupId(), request.userId());

        AutoShareRule rule = ruleRepository.findByPaymentMethodId(request.paymentMethodId())
                .orElseGet(request::toDomain);
        rule.changeGroup(request.groupId());
        AutoShareRule saved = ruleRepository.save(rule);

        if (!request.includeThisMonth()) {
            return AutoShareRuleRes.of(saved, 0);
        }

        List<ShareableRecord> records = thisMonthUnshared(saved);
        recordShareRepository.saveAll(records.stream()
                .map(record -> RecordShare.byRule(record, saved.getGroupId()))
                .toList());

        return AutoShareRuleRes.of(saved, records.size());
    }

    @Override
    @Transactional
    public void turnOff(AutoShareRuleServiceCardReq request) {
        ledgerReader.requirePaymentMethodOwner(request.paymentMethodId(), request.userId());

        ruleRepository.deleteByPaymentMethodId(request.paymentMethodId());
    }

    @Override
    @Transactional
    public void deleteOf(AutoShareRuleServiceDeletedReq request) {
        ruleRepository.deleteByPaymentMethodId(request.paymentMethodId());
    }

    @Override
    @Transactional
    public void removeMember(ShareServiceMemberLeftReq request) {
        ruleRepository.deleteByGroupIdAndUserId(request.groupId(), request.userId());
    }

    @Override
    @Transactional
    public void withdraw(ShareServiceWithdrawReq request) {
        ruleRepository.deleteByUserId(request.userId());
    }

    @Override
    @Transactional(readOnly = true)
    public AutoShareRuleStateRes getRule(AutoShareRuleServiceCardReq request) {
        ledgerReader.requirePaymentMethodOwner(request.paymentMethodId(), request.userId());

        return ruleRepository.findByPaymentMethodId(request.paymentMethodId())
                .map(rule -> AutoShareRuleStateRes.of(rule, groupReader.findAsMember(rule.getGroupId(),
                        request.userId())))
                .orElseGet(() -> AutoShareRuleStateRes.off(request.paymentMethodId()));
    }

    @Override
    @Transactional(readOnly = true)
    public AutoSharePreviewRes getPreview(AutoShareRuleServicePreviewReq request) {
        ledgerReader.requirePaymentMethodOwner(request.paymentMethodId(), request.userId());
        groupReader.getAsMember(request.groupId(), request.userId());

        return AutoSharePreviewRes.of(thisMonthUnshared(request.toDomain()));
    }

    @Override
    @Transactional(readOnly = true)
    public List<AutoShareCardRes> getMyCards(AutoShareRuleServiceGroupReq request) {
        Set<Long> ruled = ruleRepository.findByGroupIdAndUserId(request.groupId(), request.userId()).stream()
                .map(AutoShareRule::getPaymentMethodId)
                .collect(Collectors.toSet());
        if (ruled.isEmpty()) {
            return List.of();
        }

        return ledgerReader.findCards(request.userId()).stream()
                .filter(card -> ruled.contains(card.paymentMethodId()))
                .sorted(Comparator.comparingInt(ShareCard::sortOrder))
                .map(AutoShareCardRes::from)
                .toList();
    }

    @Override
    @Transactional(readOnly = true)
    public int countMemberRules(ShareServiceMemberReq request) {
        return ruleRepository.countByGroupIdAndUserId(request.groupId(), request.userId());
    }

    private List<ShareableRecord> thisMonthUnshared(AutoShareRule rule) {
        List<ShareableRecord> records = ledgerReader.findOfRuleInMonth(rule, YearMonth.now(clock)).stream()
                .filter(ShareableRecord::isRuleShareable)
                .toList();
        Set<Long> taken = recordShareRepository.findAccountBookIdsIn(records.stream()
                .map(ShareableRecord::accountId)
                .toList());

        return records.stream()
                .filter(record -> !taken.contains(record.accountId()))
                .toList();
    }
}
