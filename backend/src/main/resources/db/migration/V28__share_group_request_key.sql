-- 응답을 못 받아 다시 보낸 그룹 만들기가 두 그룹이 되지 않게, 앱이 붙인 요청 열쇠를 함께 둔다.

alter table share_group
    add column request_key varchar(64) null comment '만들기 요청 열쇠. 같은 요청이 두 번 와도 한 그룹만 만든다';

alter table share_group
    add constraint uk_share_group_created_by_request_key unique (created_by, request_key);
