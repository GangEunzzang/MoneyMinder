package com.moneyminder.domain.invest.policy.domain.type;

public enum Verdict {
    MET,
    NOT_MET,
    NEED_INPUT,
    SELF_CHECK;

    public static Verdict of(boolean met) {
        return met ? MET : NOT_MET;
    }
}
