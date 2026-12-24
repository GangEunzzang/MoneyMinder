package com.moneyminder.domain.guardcheck.application.port.in;

import com.moneyminder.domain.guardcheck.application.port.out.LeakyStore;

public interface LeakyQuery {

    LeakyStore findStore();
}
