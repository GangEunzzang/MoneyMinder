package com.moneyminder.domain.invest.market.application.port.out;

import com.moneyminder.domain.invest.market.domain.ReferenceRate;
import java.util.List;

public interface ReferenceRateRepository {

    List<ReferenceRate> findAllInOrder();
}
