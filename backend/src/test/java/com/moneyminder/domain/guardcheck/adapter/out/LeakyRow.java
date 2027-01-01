package com.moneyminder.domain.guardcheck.adapter.out;

import jakarta.persistence.Enumerated;
import java.time.DayOfWeek;
import org.hibernate.annotations.SQLDelete;
import org.springframework.data.jpa.repository.Modifying;

@SQLDelete(sql = "")
public class LeakyRow {

    @Enumerated
    private DayOfWeek day;

    @Modifying(clearAutomatically = true)
    public void bulkUpdate() {
    }
}
