package org.uorderflow.service.productCategory;

import jakarta.persistence.EntityNotFoundException;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.uorderflow.infra.exception.BusinessRuleException;
import org.uorderflow.model.*;
import org.uorderflow.repository.*;
import java.util.Optional;
import static org.assertj.core.api.Assertions.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class ProductCategoryValidationTest {
    @Mock ProductCategoryRepository categoryRepository;
    @Mock ProductRepository productRepository;

    @Test void categoryValidationRejectsDeletionWhileProductsRemain() {
        ProductCategoryValidation validation = new ProductCategoryValidation(categoryRepository, productRepository);
        when(productRepository.existsByProductCategoryId(3L)).thenReturn(true);
        assertThatThrownBy(() -> validation.validateCategoryDeletion(3L))
                .isInstanceOf(BusinessRuleException.class)
                .hasMessage("Cannot delete a category while there are products linked to it.");
    }

    @Test void returnsFoundCategory() {
        ProductCategory category=mock(ProductCategory.class);
        when(categoryRepository.findById(3L)).thenReturn(Optional.of(category));
        assertThat(new ProductCategoryValidation(categoryRepository,productRepository).validateProductCategory(3L)).isSameAs(category);
    }

    @Test void reportsMissingCategoryAndAllowsDeletionWithoutProducts() {
        ProductCategoryValidation validation = new ProductCategoryValidation(categoryRepository, productRepository);
        when(categoryRepository.findById(99L)).thenReturn(Optional.empty());
        assertThatThrownBy(() -> validation.validateProductCategory(99L))
                .isInstanceOf(EntityNotFoundException.class)
                .hasMessage("ProductCategory not found with id 99.");
        when(productRepository.existsByProductCategoryId(5L)).thenReturn(false);
        assertThatCode(() -> validation.validateCategoryDeletion(5L)).doesNotThrowAnyException();
    }
}
