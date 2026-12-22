-- 로그인 화면에 보일 소셜 로그인. is_open 을 고치면 앱 재배포 없이 바로 반영된다.
-- Apple 은 iOS 에서 늘 보여야 하므로(App Store 4.8) 행을 두지 않는다.

create table login_provider
(
    id          bigint      not null auto_increment comment '로그인 제공자 고유 식별자',
    provider    varchar(20) not null comment '제공자 (KAKAO, NAVER, GOOGLE)',
    is_open     bit         not null default false comment '로그인 화면에 보일지',
    sort_order  int         not null default 0 comment '보이는 순서',
    create_time datetime(6) not null,
    update_time datetime(6) not null,
    primary key (id),
    constraint uk_login_provider_provider unique (provider)
) engine = InnoDB;

insert into login_provider (provider, is_open, sort_order, create_time, update_time)
values ('KAKAO', true, 1, current_timestamp(6), current_timestamp(6)),
       ('NAVER', false, 2, current_timestamp(6), current_timestamp(6)),
       ('GOOGLE', true, 3, current_timestamp(6), current_timestamp(6));
