package com.moneyminder.domain.guardcheck.domain;

import jakarta.servlet.http.HttpServletRequest;

public record LeakyModel(HttpServletRequest request) {

}
