-- 금리 숫자에는 어디서 확인한 값인지가 따라다녀야 한다. 확인하지 못한 값은 출처를 비워 둔다.

alter table reference_rate
    add column source varchar(255) null comment '출처. 확인하지 못한 값은 비어 있다';

update reference_rate
set source = '한국은행 금융통화위원회 2026년 11월 26일 결정'
where code = 'BOK_BASE';
