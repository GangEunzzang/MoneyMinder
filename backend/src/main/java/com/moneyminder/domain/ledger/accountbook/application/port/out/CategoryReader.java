package com.moneyminder.domain.ledger.accountbook.application.port.out;

import com.moneyminder.domain.ledger.accountbook.domain.AccountBookCategory;
import java.util.Collection;
import java.util.Map;

public interface CategoryReader {

    boolean isUsableBy(String categoryCode, Long userId);

    Map<String, AccountBookCategory> findByCodes(Collection<String> categoryCodes);
}
