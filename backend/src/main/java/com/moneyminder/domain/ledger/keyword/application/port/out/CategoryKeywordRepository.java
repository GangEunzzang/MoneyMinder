package com.moneyminder.domain.ledger.keyword.application.port.out;

import com.moneyminder.domain.ledger.keyword.domain.KeywordGroup;
import java.util.List;

public interface CategoryKeywordRepository {

    List<KeywordGroup> findGroupsInOrder();
}
