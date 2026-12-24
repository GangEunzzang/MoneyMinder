package com.moneyminder.monitoring.application.port.in;

import com.moneyminder.global.failure.RequestCrashed;
import com.moneyminder.global.failure.RequestRejected;

public interface FailureAlertUseCase {

    void report(RequestCrashed crash);

    void report(RequestRejected rejection);
}
