package com.moneyminder.domain.account.auth.application.port.out;

import com.moneyminder.domain.account.auth.domain.LoginGrant;
import java.util.Optional;

public interface LoginCodeRepository {

    void save(String code, LoginGrant grant);

    Optional<LoginGrant> consume(String code);
}
