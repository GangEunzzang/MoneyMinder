package com.moneyminder.domain.market.application.port.out;

import com.moneyminder.domain.market.domain.ReferenceRate;
import java.util.List;

public interface ReferenceRateRepository {

    List<ReferenceRate> findAllInOrder();
}
