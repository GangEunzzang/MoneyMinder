package com.moneyminder.domain.sharing.group.adapter.out.user;

import com.moneyminder.domain.account.user.application.port.in.UserQuery;
import com.moneyminder.domain.account.user.application.port.in.dto.response.UserNicknameResult;
import com.moneyminder.domain.sharing.group.application.port.out.MemberNicknameReader;
import java.util.Collection;
import java.util.HashMap;
import java.util.Map;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

@RequiredArgsConstructor
@Component
public class MemberNicknameReaderAdapter implements MemberNicknameReader {

    private final UserQuery userQuery;

    @Override
    public Map<Long, String> findNicknames(Collection<Long> userIds) {
        Map<Long, String> nicknames = new HashMap<>();

        for (UserNicknameResult user : userQuery.findNicknames(userIds)) {
            if (user.nickname() != null) {
                nicknames.put(user.userId(), user.nickname());
            }
        }

        return nicknames;
    }
}
