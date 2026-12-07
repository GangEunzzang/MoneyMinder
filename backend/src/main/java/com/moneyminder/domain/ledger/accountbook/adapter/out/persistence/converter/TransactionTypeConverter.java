package com.moneyminder.domain.ledger.accountbook.adapter.out.persistence.converter;

import com.moneyminder.domain.ledger.accountbook.domain.type.TransactionType;
import jakarta.persistence.AttributeConverter;
import jakarta.persistence.Converter;
import org.springframework.stereotype.Component;

@Component
@Converter
public class TransactionTypeConverter implements AttributeConverter<TransactionType, String> {

    @Override
    public String convertToDatabaseColumn(TransactionType transactionType) {
        return transactionType.getDbCode();
    }

    @Override
    public TransactionType convertToEntityAttribute(String dbData) {
        return TransactionType.fromDbCode(dbData);
    }
}
