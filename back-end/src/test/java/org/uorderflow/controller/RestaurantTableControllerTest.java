package org.uorderflow.controller;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.web.util.UriComponentsBuilder;
import org.uorderflow.dto.restaurantTable.*;
import org.uorderflow.service.restaurantTable.RestaurantTableService;
import java.util.List;
import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class RestaurantTableControllerTest {
    @Mock RestaurantTableService service;
    private RestaurantTableResponseDTO table() { return new RestaurantTableResponseDTO(3L, 7); }

    @Test void createReturnsCreatedLocationAndTable() {
        when(service.create(any())).thenReturn(table());
        var response = new RestaurantTableController(service).create(new RestaurantTableCreateDTO(7), UriComponentsBuilder.newInstance());
        assertThat(response.getStatusCode().value()).isEqualTo(201);
        assertThat(response.getHeaders().getLocation().getPath()).isEqualTo("/api/restaurant-tables/3");
        assertThat(response.getBody()).isEqualTo(table());
        verify(service).create(any());
    }
    @Test void findAllReturnsTables() {
        when(service.findAll()).thenReturn(List.of(table()));
        assertThat(new RestaurantTableController(service).findAll().getBody()).containsExactly(table());
        verify(service).findAll();
    }
    @Test void findByIdReturnsTable() {
        when(service.findById(3L)).thenReturn(table());
        assertThat(new RestaurantTableController(service).findById(3L).getBody()).isEqualTo(table());
        verify(service).findById(3L);
    }
    @Test void updateReturnsTable() {
        when(service.update(eq(3L), any())).thenReturn(table());
        assertThat(new RestaurantTableController(service).update(3L, new RestaurantTableUpdateDTO(8)).getBody()).isEqualTo(table());
        verify(service).update(eq(3L), any());
    }
    @Test void deleteReturnsNoContent() {
        assertThat(new RestaurantTableController(service).delete(3L).getStatusCode().value()).isEqualTo(204);
        verify(service).delete(3L);
    }
}
