package com.moneyminder.domain.guardcheck.application.service;

import jakarta.servlet.http.HttpServletRequest;

public class LeakyTokenService {

    public String tokenOf(HttpServletRequest request) {
        return request.getHeader("Authorization");
    }
}
