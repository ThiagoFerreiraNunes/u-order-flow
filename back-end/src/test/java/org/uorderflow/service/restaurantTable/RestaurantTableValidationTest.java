package org.uorderflow.service.restaurantTable;

import jakarta.persistence.EntityNotFoundException;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.uorderflow.enums.bill.BillStatus;
import org.uorderflow.infra.exception.BusinessRuleException;
import org.uorderflow.model.*;
import org.uorderflow.repository.*;
import java.util.Optional;
import static org.assertj.core.api.Assertions.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class RestaurantTableValidationTest {
    @Mock RestaurantTableRepository tableRepository;
    @Mock BillRepository billRepository;

    @Test void tableValidationRejectsDeletionWhileAnOpenBillExists() {
        RestaurantTableValidation validation = new RestaurantTableValidation(tableRepository, billRepository);
        when(billRepository.existsByRestaurantTableIdAndStatus(4L, BillStatus.OPEN)).thenReturn(true);
        assertThatThrownBy(() -> validation.validateTableDeletion(4L))
                .isInstanceOf(BusinessRuleException.class)
                .hasMessage("Cannot delete a restaurant table while there is an open bill linked to it.");
    }

    @Test void returnsFoundTable() { RestaurantTable table=mock(RestaurantTable.class); when(tableRepository.findById(4L)).thenReturn(Optional.of(table)); assertThat(new RestaurantTableValidation(tableRepository,billRepository).validateRestaurantTable(4L)).isSameAs(table); }

    @Test void reportsMissingTableAndAllowsDeletionWithoutOpenBill() {
        RestaurantTableValidation validation = new RestaurantTableValidation(tableRepository, billRepository);
        when(tableRepository.findById(99L)).thenReturn(Optional.empty());
        assertThatThrownBy(() -> validation.validateRestaurantTable(99L))
                .isInstanceOf(EntityNotFoundException.class)
                .hasMessage("RestaurantTable not found with id 99.");
        when(billRepository.existsByRestaurantTableIdAndStatus(8L, BillStatus.OPEN)).thenReturn(false);
        assertThatCode(() -> validation.validateTableDeletion(8L)).doesNotThrowAnyException();
    }
}
