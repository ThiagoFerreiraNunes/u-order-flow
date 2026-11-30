package org.uorderflow.controller;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.uorderflow.dto.order.*;
import org.uorderflow.service.order.OrderService;
import java.util.List;
import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class OrderControllerTest {
    @Mock OrderService orderService;
    private OrderDetailsResponseDTO order() {
        return new OrderDetailsResponseDTO(1L, "Waiting", "", "", "", null, null, "R$ 0,00", List.of());
    }

    @Test void findAllReturnsPageAndForwardsFilters() {
        var page = Page.<OrderSummaryResponseDTO>empty(); var pageable = PageRequest.of(0, 10);
        when(orderService.findAll(isNull(), eq(pageable))).thenReturn(page);
        assertThat(new OrderController(orderService).findAll(null, pageable).getBody()).isSameAs(page);
        verify(orderService).findAll(isNull(), eq(pageable));
    }
    @Test void findByIdReturnsOrder() {
        when(orderService.findById(1L)).thenReturn(order());
        assertThat(new OrderController(orderService).findById(1L).getBody().id()).isEqualTo(1L);
        verify(orderService).findById(1L);
    }
    @Test void updateReturnsOrder() {
        when(orderService.update(eq(1L), any())).thenReturn(order());
        assertThat(new OrderController(orderService).update(1L, new OrderUpdateDTO(null, List.of())).getBody().id()).isEqualTo(1L);
        verify(orderService).update(eq(1L), any());
    }
    @Test void cancelOrderReturnsOrder() {
        when(orderService.cancelOrder(1L)).thenReturn(order());
        assertThat(new OrderController(orderService).cancelOrder(1L).getBody().id()).isEqualTo(1L);
        verify(orderService).cancelOrder(1L);
    }
    @Test void prepareOrderReturnsOrder() {
        when(orderService.prepareOrder(1L)).thenReturn(order());
        assertThat(new OrderController(orderService).prepareOrder(1L).getBody().id()).isEqualTo(1L);
        verify(orderService).prepareOrder(1L);
    }
    @Test void markAsReadyReturnsOrder() {
        when(orderService.markAsReady(1L)).thenReturn(order());
        assertThat(new OrderController(orderService).markAsReady(1L).getBody().id()).isEqualTo(1L);
        verify(orderService).markAsReady(1L);
    }
    @Test void deliverOrderReturnsOrder() {
        when(orderService.deliverOrder(1L)).thenReturn(order());
        assertThat(new OrderController(orderService).deliverOrder(1L).getBody().id()).isEqualTo(1L);
        verify(orderService).deliverOrder(1L);
    }
}
