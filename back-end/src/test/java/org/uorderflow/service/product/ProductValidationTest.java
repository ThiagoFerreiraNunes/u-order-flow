package org.uorderflow.service.product;

import jakarta.persistence.EntityNotFoundException;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.uorderflow.enums.order.OrderStatus;
import org.uorderflow.infra.exception.BusinessRuleException;
import org.uorderflow.model.*;
import org.uorderflow.repository.*;
import java.util.List;
import java.util.Optional;
import static org.assertj.core.api.Assertions.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class ProductValidationTest {
    @Mock ProductRepository productRepository;
    @Mock OrderProductRepository orderProductRepository;

    @Test void productValidationRejectsDeletionWhenAnyActiveOrderContainsIt() {
        ProductValidation validation = new ProductValidation(productRepository, orderProductRepository);
        when(orderProductRepository.existsByProductIdAndOrderStatusIn(2L, List.of(OrderStatus.WAITING, OrderStatus.PREPARING)))
                .thenReturn(true);
        assertThatThrownBy(() -> validation.validateProductDeletion(2L))
                .isInstanceOf(BusinessRuleException.class)
                .hasMessage("Cannot delete a product while there are active orders (Waiting or Preparing) containing it.");
    }

    @Test void returnsFoundProductWithDetails() {
        Product product=mock(Product.class);
        when(productRepository.findByIdWithDetails(2L)).thenReturn(Optional.of(product));
        assertThat(new ProductValidation(productRepository,orderProductRepository).validateProduct(2L)).isSameAs(product);
    }

    @Test void reportsMissingProductAndAllowsDeletionWithoutActiveOrders() {
        ProductValidation validation = new ProductValidation(productRepository, orderProductRepository);
        when(productRepository.findByIdWithDetails(99L)).thenReturn(Optional.empty());
        assertThatThrownBy(() -> validation.validateProduct(99L))
                .isInstanceOf(EntityNotFoundException.class)
                .hasMessage("Product not found with id 99.");

        when(orderProductRepository.existsByProductIdAndOrderStatusIn(7L, List.of(OrderStatus.WAITING, OrderStatus.PREPARING)))
                .thenReturn(false);
        assertThatCode(() -> validation.validateProductDeletion(7L)).doesNotThrowAnyException();
    }
}
