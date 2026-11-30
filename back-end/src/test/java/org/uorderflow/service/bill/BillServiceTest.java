package org.uorderflow.service.bill;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.uorderflow.dto.bill.BillCreateDTO;
import org.uorderflow.dto.bill.BillUpdateDTO;
import org.uorderflow.enums.bill.BillAction;
import org.uorderflow.enums.bill.BillStatus;
import org.uorderflow.model.*;
import org.uorderflow.repository.*;
import org.uorderflow.service.restaurantTable.RestaurantTableValidation;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.ArrayList;
import static org.assertj.core.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class BillServiceTest {
    @Mock BillRepository billRepository;
    @Mock BillValidation billValidation;
    @Mock RestaurantTableValidation tableValidation;

    @Test void billServiceCancelsBillAndDelegatesValidation() {
        Bill bill = new Bill(7L, "Guest", BillStatus.OPEN, LocalDateTime.now(), null, null, new ArrayList<>());
        when(billValidation.validateBill(7L, BillAction.CANCEL)).thenReturn(bill);
        var service = new BillService(billRepository, billValidation, tableValidation);

        var response = service.cancelBill(7L);

        assertThat(bill.getStatus()).isEqualTo(BillStatus.CANCELLED);
        assertThat(response.id()).isEqualTo(7L);
        verify(billValidation).validateBill(7L, BillAction.CANCEL);
    }

    @Test void billServiceClosesAndPaysAfterValidation() {
        Bill closing = new Bill(12L, "Guest", BillStatus.OPEN, LocalDateTime.now(), null, null, new ArrayList<>());
        Bill paying = new Bill(13L, "Guest", BillStatus.CLOSED, LocalDateTime.now(), null, null, new ArrayList<>());
        when(billValidation.validateBill(12L, BillAction.CLOSE)).thenReturn(closing);
        when(billValidation.validateBill(13L, BillAction.PAY)).thenReturn(paying);
        var service = new BillService(billRepository, billValidation, tableValidation);

        service.closeBill(12L);
        service.payBill(13L);

        assertThat(closing.getStatus()).isEqualTo(BillStatus.CLOSED);
        assertThat(paying.getStatus()).isEqualTo(BillStatus.PAID);
        assertThat(paying.getPaidAt()).isNotNull();
    }

    @Test void billServiceCreatesUpdatesAndFiltersByDate() {
        var service = new BillService(billRepository, billValidation, tableValidation);
        var pageable = PageRequest.of(0, 10);
        when(billRepository.findAllPaged(pageable)).thenReturn(Page.empty());
        var date = LocalDate.of(2026, 11, 29);
        when(billRepository.findAllPagedByDate(eq(date.atStartOfDay()), eq(date.atTime(LocalTime.MAX)), eq(pageable)))
                .thenReturn(Page.empty());
        assertThat(service.findAll(null, pageable)).isEmpty();
        assertThat(service.findAll(date, pageable)).isEmpty();

        var created = service.createBill(new BillCreateDTO("Guest", null));
        assertThat(created.customer()).isEqualTo("Guest");
        verify(billRepository).save(any(Bill.class));

        Bill bill = new Bill(14L, "Guest", BillStatus.OPEN, LocalDateTime.now(), null, null, new ArrayList<>());
        when(billValidation.validateBill(14L, BillAction.UPDATE)).thenReturn(bill);
        assertThat(service.update(14L, new BillUpdateDTO("Updated", null)).customer()).isEqualTo("Updated");
    }

    @Test void billLookupUsesValidationAndCreationIncludesValidatedTable() {
        Bill bill = new Bill(21L, "Guest", BillStatus.OPEN, LocalDateTime.now(), null, null, new ArrayList<>());
        when(billValidation.validateBill(21L, null)).thenReturn(bill);
        RestaurantTable table = new RestaurantTable(3L, 4, false);
        when(tableValidation.validateRestaurantTable(3L)).thenReturn(table);
        var service = new BillService(billRepository, billValidation, tableValidation);

        assertThat(service.findById(21L).id()).isEqualTo(21L);
        var created = service.createBill(new BillCreateDTO("Ana", 3L));
        assertThat(created.restaurantTable()).isEqualTo(4);
        verify(tableValidation).validateRestaurantTable(3L);
    }
}
