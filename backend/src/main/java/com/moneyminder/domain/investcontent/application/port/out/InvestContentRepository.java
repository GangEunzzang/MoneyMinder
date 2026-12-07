package com.moneyminder.domain.investcontent.application.port.out;

import com.moneyminder.domain.investcontent.domain.GlossaryTerm;
import com.moneyminder.domain.investcontent.domain.InvestGroup;
import com.moneyminder.domain.investcontent.domain.InvestParameter;
import com.moneyminder.domain.investcontent.domain.InvestText;
import java.util.List;

public interface InvestContentRepository {

    List<InvestGroup> findGroupsInOrder();

    List<GlossaryTerm> findGlossaryInOrder();

    List<InvestParameter> findParametersInOrder();

    List<InvestText> findTexts();
}
