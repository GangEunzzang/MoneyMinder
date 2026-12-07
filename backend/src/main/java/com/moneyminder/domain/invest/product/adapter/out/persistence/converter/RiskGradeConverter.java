package com.moneyminder.domain.invest.product.adapter.out.persistence.converter;

import com.moneyminder.domain.invest.product.domain.type.RiskGrade;
import jakarta.persistence.AttributeConverter;
import jakarta.persistence.Converter;

@Converter
public class RiskGradeConverter implements AttributeConverter<RiskGrade, String> {

    @Override
    public String convertToDatabaseColumn(RiskGrade attribute) {
        return attribute == null ? null : attribute.getCode();
    }

    @Override
    public RiskGrade convertToEntityAttribute(String dbData) {
        return dbData == null ? null : RiskGrade.fromCode(dbData);
    }
}
