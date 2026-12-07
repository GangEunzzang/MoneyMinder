package com.moneyminder.domain.invest.content.application.port.out;

import com.moneyminder.domain.invest.content.domain.GlossaryTerm;
import com.moneyminder.domain.invest.content.domain.InvestGroup;
import com.moneyminder.domain.invest.content.domain.InvestParameter;
import com.moneyminder.domain.invest.content.domain.InvestText;
import java.util.List;

public interface InvestContentRepository {

    List<InvestGroup> findGroupsInOrder();

    List<GlossaryTerm> findGlossaryInOrder();

    List<InvestParameter> findParametersInOrder();

    List<InvestText> findTexts();
}
