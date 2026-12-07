package com.moneyminder.domain.invest.product.application.port.out;

import com.moneyminder.domain.invest.product.domain.InvestProduct;
import com.moneyminder.domain.invest.product.domain.InvestProductDetail;
import java.util.List;
import java.util.Optional;

public interface InvestProductRepository {

    List<InvestProduct> findAllInOrder();

    Optional<InvestProductDetail> findDetailByCode(String code);
}
