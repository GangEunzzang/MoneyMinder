-- 공유 그룹 · 멤버 · 초대 링크와 멤버 표시용 닉네임.
-- 멤버는 나가면 행을 지운다. 그룹은 마지막 멤버가 나가면 is_deleted 만 켠다. 초대 토큰은 원문 없이 SHA-256 만 둔다.

alter table users
    add column nickname varchar(20) null comment '공유 그룹에서 보이는 이름';

create table share_group
(
    id          bigint      not null auto_increment comment '공유 그룹 고유 식별자',
    name        varchar(30) not null comment '그룹 이름',
    created_by  bigint      not null comment '만든 사용자 식별자',
    is_deleted  bit default false comment '삭제 여부. 마지막 멤버가 나가면 켠다',
    create_time datetime(6) not null,
    update_time datetime(6) not null,
    primary key (id)
) engine = InnoDB;

create table share_group_member
(
    id          bigint      not null auto_increment comment '그룹 멤버 고유 식별자',
    group_id    bigint      not null comment '공유 그룹 식별자',
    user_id     bigint      not null comment '사용자 식별자',
    role        varchar(10) not null comment '역할 (ADMIN, MEMBER)',
    joined_at   datetime(6) not null comment '들어온 시각. 관리자를 넘겨받을 순서다',
    create_time datetime(6) not null,
    update_time datetime(6) not null,
    primary key (id),
    constraint uk_share_group_member_group_user unique (group_id, user_id)
) engine = InnoDB;

create index idx_share_group_member_user_id on share_group_member (user_id);

create table share_group_invite
(
    id          bigint      not null auto_increment comment '초대 링크 고유 식별자',
    group_id    bigint      not null comment '공유 그룹 식별자',
    token_hash  varchar(64) not null comment '초대 토큰의 SHA-256 (hex). 원문은 저장하지 않는다',
    created_by  bigint      not null comment '만든 관리자 식별자',
    expires_at  datetime(6) not null comment '만료 시각 (만든 뒤 72시간)',
    revoked     bit         not null default false comment '관리자가 끊었는지',
    create_time datetime(6) not null,
    update_time datetime(6) not null,
    primary key (id),
    constraint uk_share_group_invite_token_hash unique (token_hash)
) engine = InnoDB;

create index idx_share_group_invite_group_id on share_group_invite (group_id);
