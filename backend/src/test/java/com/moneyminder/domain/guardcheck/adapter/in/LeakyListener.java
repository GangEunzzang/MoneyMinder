package com.moneyminder.domain.guardcheck.adapter.in;

import com.moneyminder.domain.guardcheck.application.port.in.LeakyQuery;
import org.springframework.dao.DataIntegrityViolationException;

public class LeakyListener {

    public void retry(LeakyQuery query) {
        try {
            query.findStore();
        } catch (DataIntegrityViolationException e) {
            throw new DataIntegrityViolationException("again", e);
        }
    }
}
