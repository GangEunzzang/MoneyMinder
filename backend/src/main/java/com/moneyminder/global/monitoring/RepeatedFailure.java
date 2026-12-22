package com.moneyminder.global.monitoring;

/** 주소는 번호를 뺀 모양(/api/v1/payment-methods/{id})으로 담아 기록이 달라도 같은 실패로 센다. */
public record RepeatedFailure(String user, String method, String path, String reason) {

}
