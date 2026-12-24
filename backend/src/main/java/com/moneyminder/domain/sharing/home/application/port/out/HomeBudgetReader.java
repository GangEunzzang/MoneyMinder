package com.moneyminder.domain.sharing.home.application.port.out;

import com.moneyminder.domain.sharing.home.domain.HomeBudget;
import java.math.BigInteger;
import java.time.YearMonth;
import java.util.Map;

public interface HomeBudgetReader {

    HomeBudget getStatus(Long groupId, YearMonth month, BigInteger spent);

    Map<Long, BigInteger> findRemainings(YearMonth month, Map<Long, BigInteger> spentByGroup);
}
