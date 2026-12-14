package com.moneyminder.domain.sharing.share;

import static org.awaitility.Awaitility.await;

import com.moneyminder.domain.ledger.accountbook.application.port.in.AccountBookUseCase;
import com.moneyminder.domain.ledger.accountbook.application.port.in.dto.request.AccountBookServiceCreateReq;
import com.moneyminder.domain.ledger.category.application.port.in.CategoryUseCase;
import com.moneyminder.domain.ledger.category.application.port.in.dto.request.CategoryServiceCreateReq;
import com.moneyminder.domain.ledger.category.application.port.out.CategoryRepository;
import com.moneyminder.domain.ledger.category.domain.Category;
import com.moneyminder.domain.ledger.category.domain.type.CategoryType;
import com.moneyminder.domain.ledger.category.domain.type.DefaultCategory;
import com.moneyminder.domain.ledger.paymentmethod.application.port.in.PaymentMethodUseCase;
import com.moneyminder.domain.ledger.paymentmethod.application.port.in.dto.request.PaymentMethodServiceCreateReq;
import com.moneyminder.domain.ledger.paymentmethod.domain.type.PaymentKind;
import com.moneyminder.domain.sharing.group.application.port.in.ShareGroupUseCase;
import com.moneyminder.domain.sharing.group.application.port.in.ShareInviteUseCase;
import com.moneyminder.domain.sharing.group.application.port.in.dto.request.ShareGroupServiceCreateReq;
import com.moneyminder.domain.sharing.group.application.port.in.dto.request.ShareInviteServiceCreateReq;
import com.moneyminder.domain.sharing.group.application.port.in.dto.request.ShareInviteServiceTokenReq;
import java.math.BigInteger;
import java.time.Duration;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

@Component
public class ShareFixture {

    private final ShareGroupUseCase shareGroupUseCase;
    private final ShareInviteUseCase shareInviteUseCase;
    private final CategoryUseCase categoryUseCase;
    private final CategoryRepository categoryRepository;
    private final PaymentMethodUseCase paymentMethodUseCase;
    private final AccountBookUseCase accountBookUseCase;
    private final JdbcTemplate jdbcTemplate;

    public ShareFixture(ShareGroupUseCase shareGroupUseCase, ShareInviteUseCase shareInviteUseCase,
            CategoryUseCase categoryUseCase, CategoryRepository categoryRepository,
            PaymentMethodUseCase paymentMethodUseCase, AccountBookUseCase accountBookUseCase,
            JdbcTemplate jdbcTemplate) {
        this.shareGroupUseCase = shareGroupUseCase;
        this.shareInviteUseCase = shareInviteUseCase;
        this.categoryUseCase = categoryUseCase;
        this.categoryRepository = categoryRepository;
        this.paymentMethodUseCase = paymentMethodUseCase;
        this.accountBookUseCase = accountBookUseCase;
        this.jdbcTemplate = jdbcTemplate;
    }

    public Long group(Long adminId, Long... memberIds) {
        Long groupId = shareGroupUseCase.create(ShareGroupServiceCreateReq.builder()
                .userId(adminId).name("그룹" + adminId).build()).groupId();

        if (memberIds.length > 0) {
            String token = shareInviteUseCase.create(ShareInviteServiceCreateReq.builder()
                    .groupId(groupId).userId(adminId).build()).token();
            for (Long memberId : memberIds) {
                shareInviteUseCase.accept(ShareInviteServiceTokenReq.builder().userId(memberId).token(token).build());
            }
        }

        return groupId;
    }

    public String category(Long userId, CategoryType type) {
        return categoryUseCase.create(CategoryServiceCreateReq.builder()
                .categoryName(type == CategoryType.INCOME ? "월급" : "식비")
                .categoryType(type)
                .userId(userId)
                .description("설명")
                .icon("cafe")
                .color("peach")
                .build()).categoryCode();
    }

    public String defaultCategory(DefaultCategory category) {
        if (!categoryRepository.existsByCategoryCode(category.getCategoryCode())) {
            categoryRepository.save(Category.builder()
                    .categoryName(category.getCategoryName())
                    .categoryCode(category.getCategoryCode())
                    .categoryType(category.getCategoryType())
                    .description(category.getCategoryName())
                    .isCustom(false)
                    .userId(Category.DEFAULT_USER_ID)
                    .build());
        }

        return category.getCategoryCode();
    }

    public Long card(Long userId) {
        return paymentMethodUseCase.create(PaymentMethodServiceCreateReq.builder()
                .userId(userId).name("카드" + System.nanoTime()).kind(PaymentKind.CARD).build()).paymentMethodId();
    }

    public Long record(Long userId, String categoryCode, Long cardId, LocalDate date, long amount,
            boolean needsReview) {
        Long accountId = accountBookUseCase.create(AccountBookServiceCreateReq.builder()
                .userId(userId)
                .categoryCode(categoryCode)
                .paymentMethodId(cardId)
                .transactionDate(date)
                .amount(BigInteger.valueOf(amount))
                .merchant("가게")
                .memo("비밀 메모")
                .needsReview(needsReview)
                .build()).accountId();
        awaitEvents();

        return accountId;
    }

    public void awaitEvents() {
        await().atMost(Duration.ofSeconds(10)).until(() -> jdbcTemplate.queryForObject(
                "select count(*) from event_publication where completion_date is null", Long.class) == 0);
    }

    public List<Map<String, Object>> shares() {
        return jdbcTemplate.queryForList(
                "select account_book_id, group_id, user_id, state, via, transaction_date from record_share"
                        + " order by account_book_id");
    }

    public Map<String, Object> shareOf(Long accountId) {
        return jdbcTemplate.queryForMap("select * from record_share where account_book_id = ?", accountId);
    }

    public long shareCount(Long accountId) {
        return jdbcTemplate.queryForObject("select count(*) from record_share where account_book_id = ?",
                Long.class, accountId);
    }

    public long ruleCount(Long paymentMethodId) {
        return jdbcTemplate.queryForObject("select count(*) from auto_share_rule where payment_method_id = ?",
                Long.class, paymentMethodId);
    }
}
