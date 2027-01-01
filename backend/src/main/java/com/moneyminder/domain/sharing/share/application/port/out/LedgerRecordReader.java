package com.moneyminder.domain.sharing.share.application.port.out;

import com.moneyminder.domain.sharing.share.domain.AutoShareRule;
import com.moneyminder.domain.sharing.share.domain.ShareCard;
import com.moneyminder.domain.sharing.share.domain.ShareableRecord;
import com.moneyminder.domain.sharing.share.domain.SharedRecordView;
import java.time.YearMonth;
import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface LedgerRecordReader {

    ShareableRecord getOwned(Long accountId, Long userId);

    Optional<ShareableRecord> find(Long accountId);

    List<ShareableRecord> findOfRuleInMonth(AutoShareRule rule, YearMonth month);

    List<SharedRecordView> findViews(Collection<Long> accountIds);

    void requirePaymentMethodOwner(Long paymentMethodId, Long userId);

    List<ShareCard> findCards(Long userId);
}
