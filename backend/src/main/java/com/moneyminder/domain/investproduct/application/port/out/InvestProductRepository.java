package com.moneyminder.domain.investproduct.application.port.out;

import com.moneyminder.domain.investproduct.domain.InvestProduct;
import com.moneyminder.domain.investproduct.domain.InvestProductDetail;
import java.util.List;
import java.util.Optional;

public interface InvestProductRepository {

    List<InvestProduct> findAllInOrder();

    Optional<InvestProductDetail> findDetailByCode(String code);
}
