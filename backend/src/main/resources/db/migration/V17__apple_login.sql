-- Apple 로그인 가입자를 받는다. 탈퇴 때 Apple 에 토큰 폐기를 요청해야 하므로 받은 리프레시 토큰을 회원별로 둔다.

alter table users
    modify column social_type enum ('GOOGLE','KAKAO','NAVER','APPLE','NORMAL') comment '가입 소셜 종류';

create table apple_credential
(
    id            bigint        not null auto_increment comment 'Apple 자격 고유 식별자',
    user_id       bigint        not null comment '사용자 고유 식별자',
    refresh_token varchar(1024) not null comment 'Apple 이 준 리프레시 토큰. 탈퇴 때 폐기에 쓴다',
    create_time   datetime(6)   not null,
    update_time   datetime(6)   not null,
    primary key (id),
    constraint uk_apple_credential_user unique (user_id)
) engine = InnoDB;
