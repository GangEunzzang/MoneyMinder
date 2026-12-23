-- 답을 못 받은 기기가 같은 것을 다시 올려도 하나만 남게 한다. 기록은 account_book.capture_key 가 이 일을 한다.

alter table category
    add column client_key varchar(100) null comment '중복 방지 키. 기기가 만든다. 지운 행에도 남아 다시 들어오는 것을 막는다';

alter table category
    add constraint uk_category_user_client unique (user_id, client_key);

alter table payment_method
    add column client_key varchar(100) null comment '중복 방지 키. 기기가 만든다. 지운 행에도 남아 다시 들어오는 것을 막는다';

alter table payment_method
    add constraint uk_payment_method_user_client unique (user_id, client_key);

alter table asset
    add column client_key varchar(100) null comment '중복 방지 키. 기기가 만든다. 지운 행에도 남아 다시 들어오는 것을 막는다';

alter table asset
    add constraint uk_asset_user_client unique (user_id, client_key);
