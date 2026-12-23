-- 무지출 확인 · 축하한 회차 · 받은 배지 · 리마인더 시각을 계정에 남기고, 끝난 회차를 그때 목표로 판정할 수 있게 목표 이력을 둔다.

alter table mission
    add column goals text null comment '목표가 바뀐 날과 그때의 목표 (JSON). 끝난 회차를 그때 목표로 판정한다';

create table mission_mark
(
    id          bigint      not null auto_increment comment '미션 표시 고유 식별자',
    user_id     bigint      not null comment '유저 식별자',
    kind        varchar(20) not null comment '표시 종류 (CONFIRMED_DAY, CELEBRATION, BADGE)',
    mark_key    varchar(60) not null comment '확인한 날 · 미션코드:회차 · 배지 코드',
    create_time datetime(6) not null,
    primary key (id),
    constraint uk_mission_mark_user_kind_key unique (user_id, kind, mark_key)
) engine = InnoDB;

create table mission_reminder
(
    id          bigint      not null auto_increment comment '미션 리마인더 고유 식별자',
    user_id     bigint      not null comment '유저 식별자',
    remind_hour integer     not null comment '알릴 시각 (0~23)',
    create_time datetime(6) not null,
    update_time datetime(6) not null,
    primary key (id),
    constraint uk_mission_reminder_user_id unique (user_id)
) engine = InnoDB;
