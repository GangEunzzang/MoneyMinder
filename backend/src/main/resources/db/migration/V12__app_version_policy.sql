-- 앱이 켜질 때 자기 버전을 물어본다. 최소 지원 버전보다 낮으면 강제, 최신 버전보다 낮으면 권고.
-- 플랫폼마다 한 행. 출시할 때 이 행의 버전을 고친다. 행이 없으면 서버는 막지 않는다.

create table app_version_policy
(
    id                    bigint       not null auto_increment comment '앱 버전 정책 고유 식별자',
    platform              varchar(10)  not null comment '플랫폼 (IOS, ANDROID)',
    min_supported_version varchar(20)  not null comment '최소 지원 버전. 이보다 낮으면 강제 업데이트',
    latest_version        varchar(20)  not null comment '최신 버전. 이보다 낮으면 업데이트 권고',
    store_url             varchar(500) null comment '스토어 주소',
    force_message         varchar(200) null comment '강제 업데이트 안내 문구. 없으면 앱 기본 문구',
    recommend_message     varchar(200) null comment '업데이트 권고 안내 문구. 없으면 앱 기본 문구',
    create_time           datetime(6)  not null,
    update_time           datetime(6)  not null,
    primary key (id),
    constraint uk_app_version_policy_platform unique (platform)
) engine = InnoDB;

insert into app_version_policy (platform, min_supported_version, latest_version, create_time, update_time)
values ('IOS', '1.0.0', '1.0.0', current_timestamp(6), current_timestamp(6));

insert into app_version_policy (platform, min_supported_version, latest_version, create_time, update_time)
values ('ANDROID', '1.0.0', '1.0.0', current_timestamp(6), current_timestamp(6));
