package com.moneyminder.domain.mission.challenge.adapter.out.persistence.converter;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.SerializationFeature;
import com.fasterxml.jackson.datatype.jsr310.JavaTimeModule;
import com.moneyminder.domain.mission.challenge.domain.MissionGoal;
import jakarta.persistence.AttributeConverter;
import jakarta.persistence.Converter;
import java.util.List;

@Converter
public class MissionGoalsConverter implements AttributeConverter<List<MissionGoal>, String> {

    private static final ObjectMapper MAPPER = new ObjectMapper()
            .registerModule(new JavaTimeModule())
            .disable(SerializationFeature.WRITE_DATES_AS_TIMESTAMPS);

    @Override
    public String convertToDatabaseColumn(List<MissionGoal> goals) {
        if (goals == null) {
            return null;
        }

        try {
            return MAPPER.writeValueAsString(goals);
        } catch (JsonProcessingException e) {
            throw new IllegalStateException("미션 목표 이력을 저장할 수 없다", e);
        }
    }

    @Override
    public List<MissionGoal> convertToEntityAttribute(String column) {
        if (column == null) {
            return List.of();
        }

        try {
            return MAPPER.readValue(column, new TypeReference<>() {
            });
        } catch (JsonProcessingException e) {
            throw new IllegalStateException("미션 목표 이력을 읽을 수 없다", e);
        }
    }
}
