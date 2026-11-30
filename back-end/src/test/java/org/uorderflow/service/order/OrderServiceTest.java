package org.uorderflow.service.order;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.uorderflow.dto.order.OrderCreateDTO;
import org.uorderflow.dto.order.OrderUpdateDTO;
import org.uorderflow.dto.orderProduct.OrderProductCreateDTO;
import org.uorderflow.enums.bill.BillAction;
import org.uorderflow.enums.bill.BillStatus;
import org.uorderflow.enums.order.OrderAction;
import org.uorderflow.enums.order.OrderStatus;
import org.uorderflow.enums.user.UserRole;
import org.uorderflow.infra.exception.BusinessRuleException;
import org.uorderflow.model.*;
import org.uorderflow.repository.*;
import org.uorderflow.service.bill.BillValidation;
import org.uorderflow.service.product.ProductValidation;
import org.uorderflow.service.user.UserValidation;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import static org.assertj.core.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class OrderServiceTest {
    @Mock OrderRepository orderRepository;
    @Mock OrderValidation orderValidation;
    @Mock BillValidation billValidation;
    @Mock ProductValidation orderProductValidation;
    @Mock UserValidation orderUserValidation;

    @Test void orderServiceAppliesStateTransitionsAndValidation() {
        User employee = new User(8L, "Cook", "cook@test.com", "secret", UserRole.COOK, false);
        Bill bill = new Bill(9L, "Guest", BillStatus.OPEN, LocalDateTime.now(), null, null, new ArrayList<>());
        Order order = new Order(10L, OrderStatus.WAITING, LocalDateTime.now(), null, new ArrayList<>(), employee, bill);
        bill.addOrder(order);
        when(orderValidation.validateOrder(10L, OrderAction.PREPARE)).thenReturn(order);
        when(orderValidation.validateOrder(10L, OrderAction.READY)).thenReturn(order);
        when(orderValidation.validateOrder(10L, OrderAction.DELIVER)).thenReturn(order);
        var service = new OrderService(orderRepository, orderValidation, billValidation, orderProductValidation, orderUserValidation);

        service.prepareOrder(10L);
        assertThat(order.getStatus()).isEqualTo(OrderStatus.PREPARING);
        service.markAsReady(10L);
        assertThat(order.getStatus()).isEqualTo(OrderStatus.READY);
        service.deliverOrder(10L);
        assertThat(order.getStatus()).isEqualTo(OrderStatus.DELIVERED);
        assertThat(order.getDeliveredAt()).isNotNull();
    }

    @Test void orderServiceCancelsWaitingOrder() {
        User employee = new User(8L, "Cook", "cook@test.com", "secret", UserRole.COOK, false);
        Bill bill = new Bill(9L, "Guest", BillStatus.OPEN, LocalDateTime.now(), null, null, new ArrayList<>());
        Order order = new Order(10L, OrderStatus.WAITING, LocalDateTime.now(), null, new ArrayList<>(), employee, bill);
        bill.addOrder(order);
        when(orderValidation.validateOrder(10L, OrderAction.CANCEL)).thenReturn(order);
        var service = new OrderService(orderRepository, orderValidation, billValidation, orderProductValidation, orderUserValidation);

        var result = service.cancelOrder(10L);

        assertThat(order.getStatus()).isEqualTo(OrderStatus.CANCELLED);
        assertThat(result.deliveredAt()).isEqualTo("Order cancelled.");
    }

    @Test void orderServiceCreatesOrderWithItemsAndRejectsUnavailableProducts() {
        User employee = new User(8L, "Waiter", "waiter@test.com", "secret", UserRole.WAITER, false);
        Bill bill = new Bill(9L, "Guest", BillStatus.OPEN, LocalDateTime.now(), null, null, new ArrayList<>());
        ProductCategory category = new ProductCategory(1L, "Food", false);
        Product product = new Product(3L, "Soup", "Hot", "soup.png", new BigDecimal("12.00"), true, false, category);
        var item = new OrderProductCreateDTO(3L, "No salt", 2);
        var request = new OrderCreateDTO(8L, java.util.List.of(item));
        when(billValidation.validateBill(9L, BillAction.ADD_ORDER)).thenReturn(bill);
        when(orderUserValidation.validateUser(8L)).thenReturn(employee);
        when(orderProductValidation.validateProduct(3L)).thenReturn(product);
        var service = new OrderService(orderRepository, orderValidation, billValidation, orderProductValidation, orderUserValidation);

        var created = service.createOrder(9L, request);
        assertThat(created.customer()).isEqualTo("Guest");
        assertThat(created.employee().name()).isEqualTo("Waiter");
        assertThat(created.items()).hasSize(1);
        verify(orderRepository).save(any(Order.class));

        Product unavailable = new Product(4L, "Unavailable", "No", "no.png", BigDecimal.ONE, false, false, category);
        when(orderProductValidation.validateProduct(4L)).thenReturn(unavailable);
        var unavailableRequest = new OrderCreateDTO(8L,
                java.util.List.of(new OrderProductCreateDTO(4L, null, 1)));
        assertThatThrownBy(() -> service.createOrder(9L, unavailableRequest)).isInstanceOf(BusinessRuleException.class);
        verify(orderRepository, times(1)).save(any(Order.class));
    }

    @Test void orderSearchUsesInclusiveStartExclusiveNextDayAndLookupAllowsUpdateWithoutItems() {
        User employee = new User(8L, "Waiter", "waiter@test.com", "secret", UserRole.WAITER, false);
        Bill bill = new Bill(9L, "Guest", BillStatus.OPEN, LocalDateTime.now(), null, null, new ArrayList<>());
        Order order = new Order(10L, OrderStatus.WAITING, LocalDateTime.now(), null, new ArrayList<>(), employee, bill);
        bill.addOrder(order);
        when(orderRepository.findAllPaged(any())).thenReturn(Page.empty());
        var pageable = PageRequest.of(0, 10);
        var date = LocalDate.of(2026, 11, 29);
        when(orderRepository.findAllPagedByDate(eq(date.atStartOfDay()), eq(date.plusDays(1).atStartOfDay()), eq(pageable)))
                .thenReturn(Page.empty());
        when(orderValidation.validateOrder(10L, null)).thenReturn(order);
        when(orderValidation.validateOrder(10L, OrderAction.UPDATE)).thenReturn(order);
        when(orderUserValidation.validateUser(8L)).thenReturn(employee);
        var service = new OrderService(orderRepository, orderValidation, billValidation, orderProductValidation, orderUserValidation);

        assertThat(service.findAll(null, pageable)).isEmpty();
        assertThat(service.findAll(date, pageable)).isEmpty();
        assertThat(service.findById(10L).id()).isEqualTo(10L);
        var updated = service.update(10L, new OrderUpdateDTO(8L, null));
        assertThat(updated.employee().name()).isEqualTo("Waiter");
        verify(orderRepository).findAllPaged(any());
        verify(orderRepository).findAllPagedByDate(date.atStartOfDay(), date.plusDays(1).atStartOfDay(), pageable);
    }
}
