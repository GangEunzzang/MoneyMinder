package com.moneyminder.domain.accountbook.application.port.out;

import com.moneyminder.domain.accountbook.domain.AccountBookCategory;
import java.util.Collection;
import java.util.Map;

public interface CategoryReader {

    boolean isUsableBy(String categoryCode, Long userId);

    Map<String, AccountBookCategory> findByCodes(Collection<String> categoryCodes);
}
