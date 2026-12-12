package com.moneyminder.domain.account.user.application.service;

import com.moneyminder.domain.account.user.application.port.in.UserWithdrawUseCase;
import com.moneyminder.domain.account.user.application.port.out.OwnedDataEraser;
import com.moneyminder.domain.account.user.application.port.out.SessionRevoker;
import com.moneyminder.domain.account.user.application.port.out.UserRepository;
import com.moneyminder.domain.account.user.domain.event.UserEvent;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@RequiredArgsConstructor
@Service
public class UserWithdrawService implements UserWithdrawUseCase {

    private final UserRepository userRepository;
    private final List<OwnedDataEraser> ownedDataErasers;
    private final SessionRevoker sessionRevoker;
    private final ApplicationEventPublisher eventPublisher;

    // 세션 폐기는 Redis 라 되돌릴 수 없다. DB 삭제가 다 끝난 뒤 마지막에 한다
    @Transactional
    @Override
    public void withdraw(Long userId) {
        ownedDataErasers.forEach(eraser -> eraser.eraseAllOf(userId));
        eventPublisher.publishEvent(new UserEvent.Withdrawn(userId));
        userRepository.findById(userId).ifPresent(userRepository::delete);
        sessionRevoker.revokeAllOf(userId);
    }
}
