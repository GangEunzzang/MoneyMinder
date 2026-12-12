-- 기록 공유와 카드 자동 공유 규칙. 둘 다 하드 삭제한다.
-- 기록 하나는 그룹 하나에만 공유한다. 공유를 끈 기록도 OPTED_OUT 으로 남겨 규칙이 다시 공유하지 않게 한다.

create table record_share
(
    id               bigint      not null auto_increment comment '기록 공유 고유 식별자',
    account_book_id  bigint      not null comment '공유한 가계부 기록 식별자',
    group_id         bigint      not null comment '공유 그룹 식별자',
    user_id          bigint      not null comment '기록 주인 식별자',
    state            varchar(10) not null comment '상태 (SHARED, OPTED_OUT). 끈 기록도 남겨 카드 규칙이 다시 공유하지 않게 한다',
    via              varchar(10) not null comment '공유한 길 (RULE, MANUAL)',
    transaction_date date        not null comment '기록 거래일의 사본. 그룹 월 조회에 쓴다',
    create_time      datetime(6) not null,
    update_time      datetime(6) not null,
    primary key (id),
    constraint uk_record_share_account_book unique (account_book_id)
) engine = InnoDB;

create index idx_record_share_group_state_date on record_share (group_id, state, transaction_date);

create table auto_share_rule
(
    id                bigint      not null auto_increment comment '카드 자동 공유 규칙 고유 식별자',
    payment_method_id bigint      not null comment '결제수단 식별자',
    group_id          bigint      not null comment '공유 그룹 식별자',
    user_id           bigint      not null comment '결제수단 주인 식별자',
    create_time       datetime(6) not null,
    update_time       datetime(6) not null,
    primary key (id),
    constraint uk_auto_share_rule_payment_method unique (payment_method_id)
) engine = InnoDB;

create index idx_auto_share_rule_group_user on auto_share_rule (group_id, user_id);
