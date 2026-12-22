package com.moneyminder.domain.account.auth.application.port.out;

import com.moneyminder.domain.account.auth.domain.type.OAuthProvider;
import java.util.List;

public interface LoginProviderRepository {

    List<OAuthProvider> findOpen();
}
