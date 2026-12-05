-- 결제 알림에서 풀어낸 거래를 받는다. 출처를 남기고, 같은 알림이 두 번 올라와도 한 건만 남게 한다.

alter table account_book
    add column source varchar(20) not null default 'MANUAL' comment '기록 출처 (MANUAL, RECURRING, NOTIFICATION, PASTE, SHORTCUT)';

alter table account_book
    add column capture_key varchar(100) null comment '자동기록 중복 방지 키. 기기가 만든다. 지운 행에도 남아 다시 들어오는 것을 막는다';

alter table account_book
    add column occurred_at datetime(6) null comment '결제 시각. 알림에서 뽑은 값';

alter table account_book
    add column needs_review bit not null default false comment '사용자 확인 대기 여부';

update account_book
set source = 'RECURRING'
where auto_recorded = true;

alter table account_book
    add constraint uk_accountbook_user_capture unique (user_id, capture_key);

alter table payment_method
    add column capture_alias varchar(50) null comment '결제 알림의 카드 표시 (예: 신한카드 1234). 끝 4자리까지만 담는다';

alter table payment_method
    add constraint uk_payment_method_user_alias unique (user_id, capture_alias);
