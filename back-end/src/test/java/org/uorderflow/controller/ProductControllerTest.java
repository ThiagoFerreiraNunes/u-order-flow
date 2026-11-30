package org.uorderflow.controller;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.web.util.UriComponentsBuilder;
import org.uorderflow.dto.product.*;
import org.uorderflow.dto.productCategory.ProductCategoryResponseDTO;
import org.uorderflow.service.product.ProductService;
import java.math.BigDecimal;
import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class ProductControllerTest {
    @Mock ProductService service;
    private ProductDetailsResponseDTO product() {
        return new ProductDetailsResponseDTO(8L, "Tea", "desc", "img", "R$ 1,00", new ProductCategoryResponseDTO(1L, "Drinks"), true);
    }

    @Test void createReturnsCreatedLocationAndProduct() {
        when(service.create(any())).thenReturn(product());
        var response = new ProductController(service).create(new ProductCreateDTO("Tea", "desc", "img", BigDecimal.ONE, 1L, true), UriComponentsBuilder.newInstance());
        assertThat(response.getStatusCode().value()).isEqualTo(201);
        assertThat(response.getHeaders().getLocation().getPath()).isEqualTo("/api/products/8");
        assertThat(response.getBody()).isEqualTo(product());
        verify(service).create(any());
    }
    @Test void findAllForwardsNameAndPageable() {
        var page = Page.<ProductSummaryResponseDTO>empty(); var pageable = PageRequest.of(0, 10);
        when(service.findAll("tea", pageable)).thenReturn(page);
        assertThat(new ProductController(service).findAll("tea", pageable).getBody()).isSameAs(page);
        verify(service).findAll("tea", pageable);
    }
    @Test void findByIdReturnsProduct() {
        when(service.findById(8L)).thenReturn(product());
        assertThat(new ProductController(service).findById(8L).getBody().id()).isEqualTo(8L);
        verify(service).findById(8L);
    }
    @Test void updateReturnsProduct() {
        when(service.update(eq(8L), any())).thenReturn(product());
        assertThat(new ProductController(service).update(8L, new ProductUpdateDTO(null, null, null, null, null, null))
                .getBody().id())
                .isEqualTo(8L);
        verify(service).update(eq(8L), any());
    }
    @Test void deleteReturnsNoContent() {
        assertThat(new ProductController(service).delete(8L).getStatusCode().value()).isEqualTo(204);
        verify(service).delete(8L);
    }
}
