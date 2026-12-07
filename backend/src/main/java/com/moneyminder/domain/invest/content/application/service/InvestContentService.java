package com.moneyminder.domain.invest.content.application.service;

import com.moneyminder.domain.invest.content.application.port.in.InvestContentQuery;
import com.moneyminder.domain.invest.content.application.port.in.dto.response.InvestContentRes;
import com.moneyminder.domain.invest.content.application.port.in.dto.response.InvestContentVersionRes;
import com.moneyminder.domain.invest.content.application.port.out.InvestContentRepository;
import com.moneyminder.domain.invest.content.domain.InvestContent;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Slf4j
@RequiredArgsConstructor
@Service
public class InvestContentService implements InvestContentQuery {

    private final InvestContentRepository investContentRepository;

    @Override
    @Transactional(readOnly = true)
    public InvestContentRes getContent() {
        return InvestContentRes.fromDomain(load());
    }

    @Override
    @Transactional(readOnly = true)
    public InvestContentVersionRes getVersion() {
        return new InvestContentVersionRes(load().version());
    }

    private InvestContent load() {
        return InvestContent.of(
                investContentRepository.findGroupsInOrder(),
                investContentRepository.findGlossaryInOrder(),
                investContentRepository.findParametersInOrder(),
                investContentRepository.findTexts());
    }
}
