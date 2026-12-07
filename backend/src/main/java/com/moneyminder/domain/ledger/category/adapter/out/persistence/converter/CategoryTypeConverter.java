package com.moneyminder.domain.ledger.category.adapter.out.persistence.converter;

import com.moneyminder.domain.ledger.category.domain.type.CategoryType;
import jakarta.persistence.AttributeConverter;
import jakarta.persistence.Converter;
import org.springframework.stereotype.Component;

@Component
@Converter
public class CategoryTypeConverter implements AttributeConverter<CategoryType, String> {

    @Override
    public String convertToDatabaseColumn(CategoryType categoryType) {
        return categoryType.getDbCode();
    }

    @Override
    public CategoryType convertToEntityAttribute(String dbData) {
        return CategoryType.fromDbCode(dbData);
    }
}
