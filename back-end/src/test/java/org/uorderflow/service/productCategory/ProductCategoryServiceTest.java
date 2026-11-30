package org.uorderflow.service.productCategory;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.uorderflow.dto.productCategory.ProductCategoryCreateDTO;
import org.uorderflow.dto.productCategory.ProductCategoryUpdateDTO;
import org.uorderflow.infra.exception.BusinessRuleException;
import org.uorderflow.model.*;
import org.uorderflow.repository.*;
import static org.assertj.core.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class ProductCategoryServiceTest {
    @Mock ProductCategoryRepository categoryRepository;
    @Mock ProductCategoryValidation categoryValidation;

    @Test void productCategoryDeletionIsBlockedWhenProductsExistAndDeletesWhenClear() {
        ProductCategory category = new ProductCategory(new ProductCategoryCreateDTO("Drinks"));
        when(categoryValidation.validateProductCategory(4L)).thenReturn(category);
        doThrow(new BusinessRuleException("Cannot delete a category while there are products linked to it."))
                .doNothing()
                .when(categoryValidation).validateCategoryDeletion(4L);
        var service = new ProductCategoryService(categoryRepository, categoryValidation);

        assertThatThrownBy(() -> service.delete(4L))
                .isInstanceOf(BusinessRuleException.class)
                .hasMessage("Cannot delete a category while there are products linked to it.");
        service.delete(4L);
        assertThat(category.getIsDeleted()).isTrue();
        verify(categoryValidation, times(2)).validateCategoryDeletion(4L);
    }

    @Test void categoryCreateAndUpdateUseCurrentDuplicateChecks() {
        when(categoryRepository.existsByName("Drinks")).thenReturn(false);
        var service = new ProductCategoryService(categoryRepository, categoryValidation);
        assertThat(service.create(new ProductCategoryCreateDTO("Drinks")).name()).isEqualTo("Drinks");
        verify(categoryRepository).save(any(ProductCategory.class));

        ProductCategory category = new ProductCategory(4L, "Drinks", false);
        when(categoryValidation.validateProductCategory(4L)).thenReturn(category);
        when(categoryRepository.existsByNameAndIdNot("Food", 4L)).thenReturn(true);
        assertThatThrownBy(() -> service.update(4L, new ProductCategoryUpdateDTO("Food")))
                .isInstanceOf(BusinessRuleException.class);
        when(categoryRepository.existsByNameAndIdNot("Tea", 4L)).thenReturn(false);
        assertThat(service.update(4L, new ProductCategoryUpdateDTO("Tea")).name()).isEqualTo("Tea");
        when(categoryRepository.findAllSorted()).thenReturn(java.util.List.of(category));
        assertThat(service.findAll()).hasSize(1);
        when(categoryValidation.validateProductCategory(4L)).thenReturn(category);
        assertThat(service.findById(4L).name()).isEqualTo("Tea");
        when(categoryRepository.existsByName("Existing")).thenReturn(true);
        assertThatThrownBy(() -> service.create(new ProductCategoryCreateDTO("Existing")))
                .isInstanceOf(BusinessRuleException.class);
    }
}
