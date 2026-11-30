package org.uorderflow.controller;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.web.util.UriComponentsBuilder;
import org.uorderflow.dto.bill.*;
import org.uorderflow.dto.order.OrderCreateDTO;
import org.uorderflow.dto.order.OrderDetailsResponseDTO;
import org.uorderflow.service.bill.BillService;
import org.uorderflow.service.order.OrderService;
import java.util.List;
import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class BillControllerTest {
    @Mock BillService billService;
    @Mock OrderService orderService;
    private BillDetailsResponseDTO bill() {
        return new BillDetailsResponseDTO(11L, "Ana", "OPEN", "", "", null, "R$ 0,00", List.of());
    }
    private OrderDetailsResponseDTO order() {
        return new OrderDetailsResponseDTO(22L, "Waiting", "", "", "", null, null, "R$ 0,00", List.of());
    }

    @Test void createBillReturnsCreatedLocation() {
        when(billService.createBill(any())).thenReturn(bill());
        var response = new BillController(billService, orderService).createBill(new BillCreateDTO("Ana", null), UriComponentsBuilder.newInstance());
        assertThat(response.getStatusCode().value()).isEqualTo(201);
        assertThat(response.getHeaders().getLocation().getPath()).isEqualTo("/api/bills/11");
        verify(billService).createBill(any());
    }

    @Test void createOrderReturnsCreatedLocation() {
        when(orderService.createOrder(anyLong(), any())).thenReturn(order());
        var response = new BillController(billService, orderService).createOrder(11L, new OrderCreateDTO(1L, List.of()), UriComponentsBuilder.newInstance());
        assertThat(response.getStatusCode().value()).isEqualTo(201);
        assertThat(response.getHeaders().getLocation().getPath()).isEqualTo("/api/orders/22");
        verify(orderService).createOrder(eq(11L), any());
    }

    @Test void findAllReturnsPageAndForwardsDateAndPageable() {
        var controller = new BillController(billService, orderService);
        var page = Page.<BillSummaryResponseDTO>empty();
        var pageable = PageRequest.of(0, 10);
        when(billService.findAll(isNull(), eq(pageable))).thenReturn(page);
        assertThat(controller.findAll(null, pageable).getBody()).isSameAs(page);
        verify(billService).findAll(isNull(), eq(pageable));
    }

    @Test void findByIdReturnsBill() {
        when(billService.findById(11L)).thenReturn(bill());
        assertThat(new BillController(billService, orderService).findById(11L).getBody().id()).isEqualTo(11L);
        verify(billService).findById(11L);
    }

    @Test void updateReturnsUpdatedBill() {
        when(billService.update(eq(11L), any())).thenReturn(bill());
        assertThat(new BillController(billService, orderService).update(11L, new BillUpdateDTO(null, null)).getBody().id()).isEqualTo(11L);
        verify(billService).update(eq(11L), any());
    }

    @Test void cancelBillReturnsUpdatedBill() {
        when(billService.cancelBill(11L)).thenReturn(bill());
        assertThat(new BillController(billService, orderService).cancelBill(11L).getBody().id()).isEqualTo(11L);
        verify(billService).cancelBill(11L);
    }

    @Test void closeBillReturnsUpdatedBill() {
        when(billService.closeBill(11L)).thenReturn(bill());
        assertThat(new BillController(billService, orderService).closeBill(11L).getBody().id()).isEqualTo(11L);
        verify(billService).closeBill(11L);
    }

    @Test void payBillReturnsUpdatedBill() {
        when(billService.payBill(11L)).thenReturn(bill());
        assertThat(new BillController(billService, orderService).payBill(11L).getBody().id()).isEqualTo(11L);
        verify(billService).payBill(11L);
    }
}
