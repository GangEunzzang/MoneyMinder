package com.moneyminder.monitoring.application.port.out;

import com.moneyminder.monitoring.domain.Alert;

/** 실패한 요청 · 작업의 스레드에서 불린다. 구현은 바깥 서버를 기다리지 않는다. */
public interface AlertSender {

    void send(Alert alert);
}
