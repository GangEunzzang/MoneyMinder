package com.moneyminder.domain.sharing.group.adapter.out.user;

import com.moneyminder.domain.account.user.application.port.in.UserQuery;
import com.moneyminder.domain.account.user.application.port.in.dto.response.UserProfileResult;
import com.moneyminder.domain.sharing.group.application.port.out.MemberProfile;
import com.moneyminder.domain.sharing.group.application.port.out.MemberProfileReader;
import java.util.Collection;
import java.util.Map;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

@RequiredArgsConstructor
@Component
public class MemberProfileReaderAdapter implements MemberProfileReader {

    private final UserQuery userQuery;

    @Override
    public Map<Long, MemberProfile> findProfiles(Collection<Long> userIds) {
        return userQuery.findProfiles(userIds).stream()
                .collect(Collectors.toMap(UserProfileResult::userId,
                        user -> new MemberProfile(user.nickname(), user.guest())));
    }
}
