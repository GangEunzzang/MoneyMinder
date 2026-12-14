package com.moneyminder.domain.sharing.budget.application.port.out;

import com.moneyminder.domain.sharing.budget.domain.SharedRecord;
import java.time.YearMonth;
import java.util.List;

public interface SharedRecordReader {

    List<SharedRecord> getMonthRecords(Long groupId, Long userId, YearMonth month);
}
