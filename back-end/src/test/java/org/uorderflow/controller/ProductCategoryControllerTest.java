package org.uorderflow.controller;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.web.util.UriComponentsBuilder;
import org.uorderflow.dto.productCategory.*;
import org.uorderflow.service.productCategory.ProductCategoryService;
import java.util.List;
import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class ProductCategoryControllerTest {
    @Mock ProductCategoryService service;
    private ProductCategoryResponseDTO category() { return new ProductCategoryResponseDTO(4L, "Drinks"); }

    @Test void createReturnsCreatedLocationAndBody() {
        when(service.create(any())).thenReturn(category());
        var response = new ProductCategoryController(service).create(new ProductCategoryCreateDTO("Drinks"), UriComponentsBuilder.newInstance());
        assertThat(response.getStatusCode().value()).isEqualTo(201);
        assertThat(response.getHeaders().getLocation().getPath()).isEqualTo("/api/product-categories/4");
        assertThat(response.getBody()).isEqualTo(category());
        verify(service).create(any());
    }
    @Test void findAllReturnsCategories() {
        when(service.findAll()).thenReturn(List.of(category()));
        assertThat(new ProductCategoryController(service).findAll().getBody()).containsExactly(category());
        verify(service).findAll();
    }
    @Test void findByIdReturnsCategory() {
        when(service.findById(4L)).thenReturn(category());
        assertThat(new ProductCategoryController(service).findById(4L).getBody()).isEqualTo(category());
        verify(service).findById(4L);
    }
    @Test void updateReturnsCategory() {
        when(service.update(eq(4L), any())).thenReturn(category());
        assertThat(new ProductCategoryController(service).update(4L, new ProductCategoryUpdateDTO("Drinks")).getBody()).isEqualTo(category());
        verify(service).update(eq(4L), any());
    }
    @Test void deleteReturnsNoContent() {
        assertThat(new ProductCategoryController(service).delete(4L).getStatusCode().value()).isEqualTo(204);
        verify(service).delete(4L);
    }
}
