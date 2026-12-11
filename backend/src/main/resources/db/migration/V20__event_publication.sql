-- Spring Modulith 1.2 의 이벤트 발행 기록. 열 · 길이 · 인덱스는 spring-modulith-events-jdbc 의 schema-mysql.sql 을 따른다.
-- id 와 날짜 타입만 JPA 엔티티(JpaEventPublication)가 기대하는 binary(16) · datetime(6) 이다. 그래야 ddl-auto=validate 를 통과하고 UUID 가 그대로 들어간다.

create table event_publication
(
    id               binary(16)    not null,
    listener_id      varchar(512)  not null,
    event_type       varchar(512)  not null,
    serialized_event varchar(4000) not null,
    publication_date datetime(6)   not null,
    completion_date  datetime(6)   default null null,
    primary key (id),
    index event_publication_by_completion_date_idx (completion_date)
) engine = InnoDB;
