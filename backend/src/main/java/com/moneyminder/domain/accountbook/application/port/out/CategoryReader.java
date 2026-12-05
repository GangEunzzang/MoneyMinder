package com.moneyminder.domain.accountbook.application.port.out;

import com.moneyminder.domain.accountbook.domain.AccountBookCategory;
import java.util.Collection;
import java.util.Map;

public interface CategoryReader {

    boolean existsByCode(String categoryCode);

    Map<String, AccountBookCategory> findByCodes(Collection<String> categoryCodes);
}
