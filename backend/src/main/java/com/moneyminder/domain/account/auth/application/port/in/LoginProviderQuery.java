package com.moneyminder.domain.account.auth.application.port.in;

import com.moneyminder.domain.account.auth.domain.type.OAuthProvider;
import java.util.List;

public interface LoginProviderQuery {

    List<OAuthProvider> findOpen();
}
