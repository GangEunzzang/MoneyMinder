package com.moneyminder.domain.guardcheck.application.service;

import com.moneyminder.domain.guardcheck.application.port.in.dto.LeakyRes;

public class LeakyService {

    public LeakyRes findOne() {
        return new LeakyRes(1L);
    }
}
