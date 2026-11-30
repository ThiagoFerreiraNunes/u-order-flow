package org.uorderflow.service.product;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.uorderflow.dto.product.ProductCreateDTO;
import org.uorderflow.dto.product.ProductUpdateDTO;
import org.uorderflow.dto.productCategory.ProductCategoryCreateDTO;
import org.uorderflow.infra.exception.BusinessRuleException;
import org.uorderflow.model.*;
import org.uorderflow.repository.*;
import org.uorderflow.service.productCategory.ProductCategoryValidation;
import java.math.BigDecimal;
import static org.assertj.core.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class ProductServiceTest {
    @Mock ProductRepository productRepository;
    @Mock ProductValidation productValidation;
    @Mock ProductCategoryValidation categoryValidation;

    @Test void productDeletionChecksActiveOrdersAndSoftDeletesProduct() {
        var category = new ProductCategory(new ProductCategoryCreateDTO("Drinks"));
        var product = new Product(new ProductCreateDTO("Tea", "Hot", "tea.png", BigDecimal.ONE, 1L, true), category);
        when(productValidation.validateProduct(3L)).thenReturn(product);
        var service = new ProductService(productRepository, productValidation, categoryValidation);

        service.delete(3L);

        assertThat(product.getIsDeleted()).isTrue();
        verify(productValidation).validateProductDeletion(3L);
    }

    @Test void productCreationPersistsWhenNameIsAvailableAndRejectsDuplicate() {
        ProductCategory category = mock(ProductCategory.class);
        when(category.getId()).thenReturn(1L);
        when(category.getName()).thenReturn("Drinks");
        when(categoryValidation.validateProductCategory(1L)).thenReturn(category);
        when(productRepository.existsByName("Tea")).thenReturn(false, true);
        var service = new ProductService(productRepository, productValidation, categoryValidation);
        var request = new ProductCreateDTO("Tea", "Hot", "tea.png", BigDecimal.ONE, 1L, true);

        assertThat(service.create(request).name()).isEqualTo("Tea");
        assertThatThrownBy(() -> service.create(request)).isInstanceOf(BusinessRuleException.class);
        verify(productRepository).save(any(Product.class));
    }

    @Test void productSearchAndUpdateUseCurrentRepositorySignatures() {
        var service = new ProductService(productRepository, productValidation, categoryValidation);
        when(productRepository.findAllPagedByName(eq("tea"), any())).thenReturn(Page.empty());
        assertThat(service.findAll("tea", PageRequest.of(0, 10))).isEmpty();

        ProductCategory category = new ProductCategory(1L, "Drinks", false);
        Product product = new Product(2L, "Tea", "Hot", "tea.png", BigDecimal.ONE, true, false, category);
        when(productValidation.validateProduct(2L)).thenReturn(product);
        when(productRepository.existsByNameAndIdNot("Green tea", 2L)).thenReturn(false);
        var updated = service.update(2L, new ProductUpdateDTO("Green tea", null, null, null, null, false));
        assertThat(updated.name()).isEqualTo("Green tea");
        assertThat(updated.isAvailable()).isFalse();
    }

    @Test void productFindByIdAndUnfilteredListReturnCurrentData() {
        var service = new ProductService(productRepository, productValidation, categoryValidation);
        var pageable = PageRequest.of(0, 10);
        when(productRepository.findAllPaged(pageable)).thenReturn(Page.empty());
        assertThat(service.findAll(" ", pageable)).isEmpty();

        ProductCategory category = new ProductCategory(1L, "Drinks", false);
        Product product = new Product(2L, "Tea", "Hot", "tea.png", BigDecimal.ONE, true, false, category);
        when(productValidation.validateProduct(2L)).thenReturn(product);
        assertThat(service.findById(2L).name()).isEqualTo("Tea");
    }

    @Test void productFindAllMapsDescriptionCorrectly() {
        var service = new ProductService(productRepository, productValidation, categoryValidation);
        var pageable = PageRequest.of(0, 10);
        ProductCategory category = new ProductCategory(1L, "Drinks", false);
        Product product = new Product(2L, "Tea", "Hot and delicious", "tea.png", BigDecimal.ONE, true, false, category);
        when(productRepository.findAllPaged(pageable)).thenReturn(new org.springframework.data.domain.PageImpl<>(java.util.List.of(product)));

        var result = service.findAll(null, pageable);
        assertThat(result.getContent()).hasSize(1);
        assertThat(result.getContent().get(0).description()).isEqualTo("Hot and delicious");
    }
}
