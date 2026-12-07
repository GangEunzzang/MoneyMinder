package com.moneyminder.domain.invest.product.domain.type;

import java.util.Arrays;
import lombok.Getter;
import lombok.RequiredArgsConstructor;

@Getter
@RequiredArgsConstructor
public enum RiskGrade {
    GRADE_1("1"),
    GRADE_2("2"),
    GRADE_3("3"),
    GRADE_4("4"),
    GRADE_5("5"),
    GRADE_6("6"),
    NONE("NONE"),
    VARIES("VARIES"),
    UNGRADED("UNGRADED");

    private final String code;

    public static RiskGrade fromCode(String code) {
        return Arrays.stream(values())
                .filter(grade -> grade.code.equals(code))
                .findFirst()
                .orElseThrow(() -> new IllegalArgumentException("unknown risk grade: " + code));
    }
}
