package com.moneyminder.domain.invest.product.adapter.out.persistence.repository;

import com.moneyminder.domain.invest.product.adapter.out.persistence.entity.InvestProductEntity;
import com.moneyminder.domain.invest.product.adapter.out.persistence.entity.InvestProductFactEntity;
import com.moneyminder.domain.invest.product.adapter.out.persistence.entity.InvestProductFaqEntity;
import com.moneyminder.domain.invest.product.adapter.out.persistence.entity.InvestProductNoteEntity;
import com.moneyminder.domain.invest.product.application.port.out.InvestProductRepository;
import com.moneyminder.domain.invest.product.domain.InvestProduct;
import com.moneyminder.domain.invest.product.domain.InvestProductDetail;
import com.moneyminder.domain.invest.product.domain.type.NoteKind;
import java.util.List;
import java.util.Optional;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Repository;

@RequiredArgsConstructor
@Repository
public class InvestProductRepositoryImpl implements InvestProductRepository {

    private final InvestProductJpaRepository productJpaRepository;
    private final InvestProductFactJpaRepository factJpaRepository;
    private final InvestProductNoteJpaRepository noteJpaRepository;
    private final InvestProductFaqJpaRepository faqJpaRepository;

    @Override
    public List<InvestProduct> findAllInOrder() {
        return productJpaRepository.findAllByOrderBySortOrderAsc().stream()
                .map(InvestProductEntity::toDomain)
                .toList();
    }

    @Override
    public Optional<InvestProductDetail> findDetailByCode(String code) {
        return productJpaRepository.findByCode(code).map(this::toDetail);
    }

    private InvestProductDetail toDetail(InvestProductEntity product) {
        String code = product.getCode();
        List<InvestProductNoteEntity> notes = noteJpaRepository.findByProductCodeOrderBySortOrderAsc(code);

        return new InvestProductDetail(
                product.toDomain(),
                factJpaRepository.findByProductCodeOrderBySortOrderAsc(code).stream()
                        .map(InvestProductFactEntity::toDomain)
                        .toList(),
                contentsOf(notes, NoteKind.GOOD),
                contentsOf(notes, NoteKind.CAUTION),
                faqJpaRepository.findByProductCodeOrderBySortOrderAsc(code).stream()
                        .map(InvestProductFaqEntity::toDomain)
                        .toList());
    }

    private List<String> contentsOf(List<InvestProductNoteEntity> notes, NoteKind kind) {
        return notes.stream()
                .filter(note -> note.isKind(kind))
                .map(InvestProductNoteEntity::getContent)
                .toList();
    }
}
