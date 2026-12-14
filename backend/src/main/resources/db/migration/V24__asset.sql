-- 개인 수기 자산과 자산 공유.
-- 자산은 is_deleted 로 지우므로 유일 제약을 두지 않는다. 자산 공유는 하드 삭제하고, 한 자산을 여러 그룹에 걸 수 있다.

create table asset
(
    id          bigint         not null auto_increment comment '자산 고유 식별자',
    user_id     bigint         not null comment '유저 식별자',
    name        varchar(20)    not null comment '자산 이름',
    amount      decimal(38, 0) not null comment '직접 적은 금액 (원)',
    as_of       date           not null comment '금액 기준일',
    kind        varchar(10)    not null comment '자산 종류 (BANK, SAVINGS, CASH)',
    is_deleted  bit default false comment '삭제 여부',
    create_time datetime(6)    not null,
    update_time datetime(6)    not null,
    primary key (id)
) engine = InnoDB;

create index idx_asset_user_id on asset (user_id);

create table asset_share
(
    id          bigint      not null auto_increment comment '자산 공유 고유 식별자',
    asset_id    bigint      not null comment '공유한 자산 식별자',
    group_id    bigint      not null comment '공유 그룹 식별자',
    user_id     bigint      not null comment '자산 주인 식별자',
    create_time datetime(6) not null,
    primary key (id),
    constraint uk_asset_share_asset_group unique (asset_id, group_id)
) engine = InnoDB;

create index idx_asset_share_group_user on asset_share (group_id, user_id);
create index idx_asset_share_user on asset_share (user_id);
