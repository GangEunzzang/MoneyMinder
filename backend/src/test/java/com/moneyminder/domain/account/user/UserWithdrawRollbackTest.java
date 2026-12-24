package com.moneyminder.domain.account.user;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doCallRealMethod;
import static org.mockito.Mockito.doThrow;

import com.moneyminder.DatabaseCleanup;
import com.moneyminder.domain.account.auth.adapter.out.persistence.redis.repository.WithdrawnUserRedisRepository;
import com.moneyminder.domain.account.user.application.port.in.UserWithdrawUseCase;
import com.moneyminder.domain.account.user.application.port.out.UserRepository;
import com.moneyminder.domain.account.user.domain.User;
import com.moneyminder.domain.ledger.accountbook.application.port.out.AccountBookRepository;
import com.moneyminder.domain.ledger.accountbook.domain.AccountBook;
import com.moneyminder.domain.ledger.accountbook.domain.type.TransactionType;
import com.moneyminder.domain.ledger.paymentmethod.application.port.out.PaymentMethodRepository;
import com.moneyminder.domain.ledger.paymentmethod.domain.PaymentMethod;
import com.moneyminder.domain.ledger.paymentmethod.domain.type.PaymentKind;
import com.moneyminder.domain.mission.challenge.application.port.in.MissionUseCase;
import com.moneyminder.domain.mission.challenge.application.port.out.MissionRepository;
import com.moneyminder.domain.mission.challenge.domain.Mission;
import com.moneyminder.domain.mission.challenge.domain.MissionChange;
import com.moneyminder.domain.mission.challenge.domain.type.MissionPeriod;
import java.math.BigInteger;
import java.time.LocalDate;
import java.util.List;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.mock.mockito.SpyBean;
import org.springframework.jdbc.core.JdbcTemplate;

@SpringBootTest
class UserWithdrawRollbackTest {

    @Autowired
    private UserWithdrawUseCase userWithdrawUseCase;

    @Autowired
    private UserRepository userRepository;

    @SpyBean
    private MissionUseCase missionUseCase;

    @Autowired
    private MissionRepository missionRepository;

    @Autowired
    private PaymentMethodRepository paymentMethodRepository;

    @Autowired
    private AccountBookRepository accountBookRepository;

    @Autowired
    private WithdrawnUserRedisRepository withdrawnUserRedisRepository;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Autowired
    private DatabaseCleanup databaseCleanup;

    private Long leaver;

    @BeforeEach
    void setUp() {
        databaseCleanup.execute();
        leaver = userRepository.save(User.normalCreate("leaver@moneyminder.com", "나감", "hashed")).getId();
        Long paymentMethodId = paymentMethodRepository
                .save(PaymentMethod.create(leaver, "신한카드", PaymentKind.CARD, null, null, 0, "신한1234", null))
                .getId();
        accountBookRepository.save(AccountBook.autoRecordOf(leaver, "FOOD", TransactionType.EXPENSE,
                BigInteger.valueOf(4_500), LocalDate.of(2026, 12, 6), "스타벅스", paymentMethodId, null));
        missionRepository.save(Mission.start(leaver, "NO_SPEND",
                new MissionChange(3, MissionPeriod.values()[0], List.of()), LocalDate.of(2026, 12, 1),
                LocalDate.of(2026, 12, 1)));
    }

    @AfterEach
    void restore() {
        doCallRealMethod().when(missionUseCase).deleteAllByUser(any());
        withdrawnUserRedisRepository.deleteAll();
    }

    @DisplayName("공유가 아닌 맥락이 지우다 실패해도 탈퇴 전체가 되돌아가고 탈퇴 표시도 남지 않는다.")
    @Test
    void whenOtherContextFails_thenWithdrawalRolledBack() {
        doThrow(new IllegalStateException("미션 삭제 실패")).when(missionUseCase).deleteAllByUser(any());

        assertThatThrownBy(() -> userWithdrawUseCase.withdraw(leaver)).isInstanceOf(IllegalStateException.class);

        assertThat(userRepository.findById(leaver)).isPresent();
        assertThat(count("account_book")).isEqualTo(1);
        assertThat(count("payment_method")).isEqualTo(1);
        assertThat(count("mission")).isEqualTo(1);
        assertThat(withdrawnUserRedisRepository.existsById(leaver)).isFalse();
    }

    private int count(String table) {
        return jdbcTemplate.queryForObject("select count(*) from " + table + " where user_id = ?", Integer.class,
                leaver);
    }
}
